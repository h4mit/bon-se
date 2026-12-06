import {
   CanActivate,
   ExecutionContext,
   ForbiddenException,
   Injectable,
   Logger
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PUBLIC_KEY } from '../decorator/public.decorator';
import { CSRF_EXEMPT_KEY } from '../decorator/csrf-exempt.decorator';
import { currentRequestId } from '../../../observability/request-context/middleware/request-context.middleware';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class CsrfGuard implements CanActivate {
   constructor(
      private readonly reflector: Reflector,
      private readonly logger: Logger
   ) {}

   canActivate(context: ExecutionContext): boolean {
      const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
         context.getHandler(),
         context.getClass()
      ]);
      if (isPublic) return true;
      const isCsrfExempt = this.reflector.getAllAndOverride<boolean>(
         CSRF_EXEMPT_KEY,
         [context.getHandler(), context.getClass()]
      );
      if (isCsrfExempt) return true;
      const req = context.switchToHttp().getRequest<Request>();
      if (!WRITE_METHODS.has(req.method.toUpperCase())) return true;
      const cookieToken = req.cookies?.mb_csrf as string | undefined;
      const headerToken = req.headers['x-csrf-token'] as string | undefined;
      if (!cookieToken || !headerToken || cookieToken !== headerToken) {
         this.logger.warn({
            event: 'csrf.rejected',
            ...(currentRequestId() ? { requestId: currentRequestId() } : {}),
            path: req.path,
            method: req.method,
            hasCookie: Boolean(cookieToken),
            hasHeader: Boolean(headerToken),
            matches: Boolean(
               cookieToken && headerToken && cookieToken === headerToken
            )
         });
         throw new ForbiddenException('csrf_invalid');
      }
      return true;
   }
}
