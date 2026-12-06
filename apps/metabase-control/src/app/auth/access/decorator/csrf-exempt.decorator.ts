import { SetMetadata } from '@nestjs/common';

export const CSRF_EXEMPT_KEY = 'metabase:csrf-exempt';

/**
 * Use only for same-site proxy routes. Authentication and Control Portal
 * mutations must continue to use the double-submit CSRF token.
 */
export const CsrfExempt = (): MethodDecorator & ClassDecorator =>
   SetMetadata(CSRF_EXEMPT_KEY, true);
