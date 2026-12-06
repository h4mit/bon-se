import helmet from 'helmet';

import { type RequestHandler } from 'express';

/**
 * CSP for API responses. They are JSON, immutable portal assets and the
 * internal Swagger UI, never a portal document, so the policy only has to
 * cover Swagger (external scripts, inline styles, data: images).
 * frame-ancestors 'self' keeps same-origin previews of assets (for example a
 * PDF inside the portal) working while blocking third-party framing.
 */
export const API_CONTENT_SECURITY_POLICY_DIRECTIVES = {
   defaultSrc: ["'self'"],
   baseUri: ["'self'"],
   objectSrc: ["'none'"],
   frameAncestors: ["'self'"],
   scriptSrc: ["'self'"],
   styleSrc: ["'self'", "'unsafe-inline'"],
   imgSrc: ["'self'", 'data:'],
   fontSrc: ["'self'", 'data:'],
   connectSrc: ["'self'"],
   formAction: ["'self'"]
};

/**
 * Every browser surface (portal domains, native WebViews loading server.url
 * and the control portal) calls /api on its own origin, so API resources are
 * not embeddable cross-origin in stage/production. Development keeps
 * cross-origin because emulators and LAN devices reach the API on another
 * host/port (for example http://10.0.2.2:4301 from the Android emulator).
 */
export function crossOriginResourcePolicy(
   production: boolean
): 'same-origin' | 'cross-origin' {
   return production ? 'same-origin' : 'cross-origin';
}

export function securityHeaders(production: boolean): RequestHandler {
   return helmet({
      contentSecurityPolicy: {
         useDefaults: false,
         directives: API_CONTENT_SECURITY_POLICY_DIRECTIVES
      },
      crossOriginResourcePolicy: {
         policy: crossOriginResourcePolicy(production)
      }
   });
}
