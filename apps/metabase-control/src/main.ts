import './config/fatal-error-log';
import 'reflect-metadata';
import './config/load-environment';
import './instrumentation';

import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import express = require('express');
import cookieParser = require('cookie-parser');

import { type NextFunction, type Request, type Response } from 'express';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { AppModule } from './app/app.module';
import { buildManualErrorResponse } from './app/observability/http-response/helper/api-response';
import { documentApiErrors } from './app/observability/http-response/helper/api-error.openapi';
import { EcsConsoleLogger } from './app/observability/logging/service/ecs-console.logger';
import { requestContextMiddleware } from './app/observability/request-context/middleware/request-context.middleware';
import { validateProductionEnvironment } from './config/validate-production-environment';
import { requiredEnvironmentVariable } from './config/environment-variable';
import { securityHeaders } from './config/security-headers';
import { configureUpstreamTls } from './config/upstream-tls';
import {
   isAllowedIp,
   isControlPlanePath,
   normalizeIp
} from './config/network-access';

function parseCsv(value: string): string[] {
   return value
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);
}

function setupSwagger(
   app: Awaited<ReturnType<typeof NestFactory.create>>
): void {
   const config = new DocumentBuilder()
      .setTitle('Bon3 Control API')
      .setDescription(
         [
            'Speed, Stability, Integration',
            'Interactive API documentation for Bon3 Control.',
            'Control Portal flow: run GET/POST /api/auth/control/setup only on an empty database, then change the initial password and use the issued cookies.',
            'Portal authentication requires X-Metabase-Portal and depends on Metapod. Object uploads depend on Metadoc.',
            'Swagger UI sends cookies and the readable CSRF cookie automatically for mutation requests.'
         ].join('\n\n')
      )
      .setVersion('1.0.0')
      .addBearerAuth(
         {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Paste your JWT access token here'
         },
         'access-token'
      )
      .addCookieAuth('mb_access', {
         type: 'apiKey',
         in: 'cookie',
         description:
            'HttpOnly session cookie issued by control login/setup or portal OTP verification'
      })
      .build();

   const openApiDocument = SwaggerModule.createDocument(app, config);
   documentApiErrors(openApiDocument);
   const parameterExamples: Record<string, unknown> = {
      portalName: 'metabank',
      portal: 'metabank',
      lang: 'fa',
      pageName: 'dashboard',
      widgetId: 'card-service-0.1.0',
      version: '0.1.0',
      serviceKey: 'card-service',
      microserviceKey: 'card',
      channel: 'web',
      key: 'metabank',
      id: '507f1f77bcf86cd799439011',
      preview: 'false',
      'X-Metabase-Portal': 'metabank'
   };
   const methods = [
      'get',
      'post',
      'put',
      'patch',
      'delete',
      'options',
      'head'
   ] as const;
   for (const pathItem of Object.values(openApiDocument.paths)) {
      for (const method of methods) {
         const operation = pathItem?.[method];
         if (!operation) continue;
         for (const parameter of operation.parameters ?? []) {
            if ('$ref' in parameter || parameter.example !== undefined)
               continue;
            const example = parameterExamples[parameter.name];
            if (example !== undefined) parameter.example = example;
         }
      }
   }

   SwaggerModule.setup('api/docs', app, openApiDocument, {
      customSiteTitle: 'Bon3 Control API Docs',
      swaggerOptions: {
         persistAuthorization: true,
         tagsSorter: 'alpha',
         operationsSorter: 'alpha',
         withCredentials: true,
         requestInterceptor: (request: {
            method?: string;
            headers?: Record<string, string>;
         }) => {
            if (typeof document === 'undefined') return request;
            const method = request.method?.toUpperCase();
            if (!method || !['POST', 'PUT', 'PATCH', 'DELETE'].includes(method))
               return request;
            const csrf = document.cookie
               .split(';')
               .map(part => part.trim())
               .find(part => part.startsWith('mb_csrf='))
               ?.split('=')
               .slice(1)
               .join('=');
            if (csrf) {
               request.headers ??= {};
               request.headers['X-CSRF-Token'] = decodeURIComponent(csrf);
            }
            return request;
         }
      }
   });
}

async function bootstrap(): Promise<void> {
   const logger = new EcsConsoleLogger();
   Logger.overrideLogger(logger);
   validateProductionEnvironment();
   if (configureUpstreamTls()) {
      Logger.warn(
         'Certificate verification is off for all backend HTTP calls',
         'UpstreamTls'
      );
   }
   const adminPort = Number(requiredEnvironmentVariable('METABASE_ADMIN_PORT'));
   const adminHost = requiredEnvironmentVariable('METABASE_ADMIN_HOST');
   const isProduction = process.env.NODE_ENV === 'production';

   const allowedOrigins = parseCsv(
      requiredEnvironmentVariable('METABASE_ADMIN_ALLOWED_ORIGINS')
   );

   const isOriginAllowed = (origin?: string): boolean => {
      if (!origin) return true;
      if (allowedOrigins.includes(origin)) return true;
      if (
         !isProduction &&
         /^(https?|capacitor):\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2|192\.168\.\d+\.\d+)(:\d+)?$/.test(
            origin
         )
      ) {
         return true;
      }
      return false;
   };

   const controlAllowedIps = parseCsv(
      requiredEnvironmentVariable('METABASE_CONTROL_ALLOWED_IPS')
   );

   const app = await NestFactory.create(AppModule, {
      logger,
      cors: {
         origin: (origin, callback) => {
            if (isOriginAllowed(origin)) {
               callback(null, true);
            } else {
               callback(null, false);
            }
         },
         credentials: true,
         methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
      }
   });

   app.enableShutdownHooks();
   app.use(securityHeaders(isProduction));

   const expressApp = app.getHttpAdapter().getInstance() as {
      set?: (name: string, value: unknown) => void;
   };

   const trustedProxyHops = Number(
      requiredEnvironmentVariable('METABASE_TRUST_PROXY_HOPS')
   );
   expressApp.set?.(
      'trust proxy',
      trustedProxyHops > 0 ? trustedProxyHops : 'loopback'
   );

   // Production widget artifacts are served through Metadoc. Local files are
   // only a development convenience and must not become a deploy dependency.
   if (!isProduction) {
      const uploads = join(process.cwd(), 'uploads', 'widgets');
      if (!existsSync(uploads)) mkdirSync(uploads, { recursive: true });
      app.use(
         '/assets/widgets',
         (req: Request, res: Response, next: NextFunction) => {
            const origin = req.headers.origin;
            if (typeof origin === 'string' && isOriginAllowed(origin)) {
               res.setHeader('Access-Control-Allow-Origin', origin);
               res.setHeader('Access-Control-Allow-Credentials', 'true');
               res.setHeader('Vary', 'Origin');
            }
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            next();
         },
         express.static(uploads, { maxAge: 0, immutable: false })
      );
   }

   app.use(cookieParser());
   app.use(requestContextMiddleware);

   app.use((req: Request, res: Response, next: NextFunction) => {
      const candidate = normalizeIp(req.ip || req.socket.remoteAddress || '');
      if (
         isControlPlanePath(req.path) &&
         !isAllowedIp(candidate, controlAllowedIps)
      ) {
         res.status(403).json(buildManualErrorResponse(req, 403, 'forbidden'));
      } else {
         next();
      }
   });

   app.useGlobalPipes(
      new ValidationPipe({
         whitelist: true,
         forbidNonWhitelisted: true,
         forbidUnknownValues: true,
         transform: true,
         transformOptions: { enableImplicitConversion: false }
      })
   );

   app.setGlobalPrefix('api');

   if (process.env.SWAGGER_ENABLED === 'true') setupSwagger(app);

   await app.listen(adminPort, adminHost);
}

void bootstrap();
