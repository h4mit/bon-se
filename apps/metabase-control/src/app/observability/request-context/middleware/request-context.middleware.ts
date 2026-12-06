import type {
   RequestLanguage,
   RequestContext
} from './types/request-context.middleware.types';
import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { trace } from '@opentelemetry/api';
import type { NextFunction, Request, Response } from 'express';
import {
   clientContextFromRequest,
   clientForwardingHeaders
} from '../helper/client-forwarding';
import {
   isPortalName,
   normalizePortalName
} from '@metabase-workspace/control/validators';
import { labelRequest } from '../../tracing/helper/request-span';
import { clientLabels } from '../helper/client-labels';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const SAFE_CHANNEL = /^[a-z-]{1,32}$/;

const requestContext = new AsyncLocalStorage<RequestContext>();

export function currentRequestId(): string | undefined {
   return requestContext.getStore()?.requestId;
}

export function currentTraceId(): string | undefined {
   return requestContext.getStore()?.traceId;
}

export function currentRequestLanguage(): RequestLanguage {
   return requestContext.getStore()?.language ?? 'fa';
}

export function currentMetapodToken(): string | undefined {
   return requestContext.getStore()?.metapodToken;
}

/** Resolved end-user facts for dependency calls; see client-forwarding.ts. */
export function currentClientForwardingHeaders(): Record<string, string> {
   return clientForwardingHeaders(requestContext.getStore()?.client);
}

export function setMetapodToken(token: string): void {
   const store = requestContext.getStore();
   if (store) store.metapodToken = token;
}

export function requestContextMiddleware(
   req: Request,
   res: Response,
   next: NextFunction
): void {
   const incoming = req.headers['x-request-id'];
   const requestId =
      typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming)
         ? incoming
         : randomUUID();
   const language = requestLanguage(req.headers['x-accept-language']);
   const traceId = trace.getActiveSpan()?.spanContext().traceId;

   req.headers['x-request-id'] = requestId;
   req.headers['x-accept-language'] = language;
   res.setHeader('X-Request-Id', requestId);
   if (traceId) res.setHeader('X-Trace-Id', traceId);
   labelRequest(req, {
      ...requestLabels(req, language),
      'metabase.request_id': requestId
   });
   const client = clientContextFromRequest(req);
   requestContext.run({ requestId, traceId, language, client }, next);
}

/** Client-sent, so for reports only; PortalResolverGuard sets the verified portal. */
function requestLabels(
   req: Request,
   language: RequestLanguage
): Record<string, string> {
   const portal = req.headers['x-metabase-portal'];
   const channel = req.headers['x-metabase-channel'];
   return {
      'metabase.lang': language,
      ...clientLabels(req.headers['user-agent']),
      ...(isPortalName(portal)
         ? { 'metabase.portal': normalizePortalName(portal) }
         : {}),
      ...(typeof channel === 'string' && SAFE_CHANNEL.test(channel)
         ? { 'metabase.channel': channel }
         : {})
   };
}

function requestLanguage(
   value: string | string[] | undefined
): RequestLanguage {
   const language = Array.isArray(value) ? value[0] : value;
   return language?.trim().toLowerCase() === 'en' ? 'en' : 'fa';
}
