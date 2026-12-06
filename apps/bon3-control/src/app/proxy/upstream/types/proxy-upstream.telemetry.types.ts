import type { ProxyRequest } from '../../types/proxy.types';

export interface UpstreamCall {
   microserviceKey: string;
   req: ProxyRequest;
   requestHeaders: Headers;
   targetUrl: string;
   durationMs: number;
}

export type UpstreamOutcome =
   'success' | 'business_error' | 'client_error' | 'server_error';
