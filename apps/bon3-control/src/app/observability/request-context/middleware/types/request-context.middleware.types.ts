import type { ClientContext } from '../../types/client-forwarding.types';

export type RequestLanguage = 'fa' | 'en';

export interface RequestContext {
   requestId: string;
   traceId?: string;
   language: RequestLanguage;
   client?: ClientContext;
}
