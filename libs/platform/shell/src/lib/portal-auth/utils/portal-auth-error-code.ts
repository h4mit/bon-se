import { HttpErrorResponse } from '@angular/common/http';

export function portalAuthErrorCode(error: unknown): string {
   if (!(error instanceof HttpErrorResponse)) return 'error.unexpected';
   const responseCode =
      typeof error.error === 'object' &&
      error.error !== null &&
      typeof (error.error as { code?: unknown }).code === 'string'
         ? (error.error as { code: string }).code
         : '';
   if (
      responseCode === 'missing_password_reset_challenge' ||
      responseCode === 'invalid_password_reset_challenge' ||
      responseCode === 'missing_registration_challenge' ||
      responseCode === 'invalid_registration_challenge'
   )
      return 'auth.challenge_missing';
   if (responseCode === 'keycloak_auth_conflict')
      return 'auth.registration.exists';
   if (responseCode === 'keycloak_request_rejected')
      return 'auth.registration.identity-invalid';
   if (error.status === 401) return 'auth.credentials_invalid';
   if (error.status === 429) return 'auth.too_many_attempts';
   if (error.status >= 500) return 'auth.service_unavailable';
   return 'auth.request_failed';
}
