import type { AuthClaims } from '@metabase-workspace/control/contracts';
import type { Request } from 'express';
import type { PortalContextValue } from '../../portal/common/types/portal-context.types';

export type ProxyCookieName = 'mb_access' | 'mb_session';

export type ProxyRequest = Omit<Request, 'cookies'> & {
   cookies?: Partial<Record<ProxyCookieName, string>>;
   user?: AuthClaims;
   portalContext?: PortalContextValue;
};

export interface ServiceProxyTarget {
   microserviceKey: string;
   url: string;
   port?: number;
   path: string;
   allowedMethods: string[];
   widgetIds: string[];
   /** Reissue the user's access token after a successful change. */
   refreshesSession?: boolean;
}
