import {
   CanActivate,
   ExecutionContext,
   ForbiddenException,
   Injectable
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthClaims } from '@metabase-workspace/control/contracts';
import { PERMISSIONS_KEY } from '../decorator/permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
   constructor(private readonly reflector: Reflector) {}

   canActivate(context: ExecutionContext): boolean {
      const needed =
         this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
            context.getHandler(),
            context.getClass()
         ]) ?? [];
      if (needed.length === 0) return true;
      const req = context
         .switchToHttp()
         .getRequest<Request & { user?: AuthClaims }>();
      const set = new Set(req.user?.permissions ?? []);
      const ok = needed.every(p => set.has(p));
      if (!ok) throw new ForbiddenException('permission_denied');
      return true;
   }
}
