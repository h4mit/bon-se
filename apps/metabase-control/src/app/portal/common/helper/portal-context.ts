import type {
   PortalContextValue,
   RequestWithPortalContext
} from '../types/portal-context.types';
import {
   createParamDecorator,
   SetMetadata,
   type ExecutionContext
} from '@nestjs/common';

export const RESOLVE_PORTAL_FROM_DOMAIN_KEY = 'resolvePortalFromDomain';

export const ResolvePortalFromDomain = (): ReturnType<typeof SetMetadata> =>
   SetMetadata(RESOLVE_PORTAL_FROM_DOMAIN_KEY, true);

export const PortalContext = createParamDecorator(
   (_: unknown, ctx: ExecutionContext): PortalContextValue =>
      ctx.switchToHttp().getRequest<RequestWithPortalContext>().portalContext ??
      {}
);
