import type { Request } from 'express';

/**
 * Client facts metabase-control forwards to its dependencies (Metapod and
 * proxied microservices) so they can rate-limit, audit and detect fraud per
 * end user instead of seeing every request as coming from the BFF.
 *
 * Values come from Express after `trust proxy` (METABASE_TRUST_PROXY_HOPS) has
 * resolved the gateway chain, so a browser cannot spoof them. The BFF is the
 * trust boundary for its dependencies: it sends one resolved value instead of
 * appending to the client-controlled X-Forwarded-For chain.
 */
export interface ClientContext {
   ip?: string;
   protocol?: 'http' | 'https';
   host?: string;
   userAgent?: string;
}

export type ClientRequest = Partial<
   Pick<Request, 'ip' | 'protocol' | 'hostname' | 'socket' | 'headers'>
>;
