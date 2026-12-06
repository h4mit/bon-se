const REQUIRED_SCOPES_ERROR = /^required scopes( .+)? not present$/;
const AUDIENCE_ERRORS = new Set([
   'required audience claim not present',
   'mismatched audience'
]);

/**
 * Stable code for a rejection by APISIX `openid-connect`, which reaches us
 * without our error envelope: its 401s and 5xx have only the gateway's default
 * body, and only its 403s carry `{ error }`. `error_description` is not used,
 * because it holds raw library text.
 */
export function apisixOidcErrorCode(
   status: number,
   wwwAuthenticate: string | null,
   payload: Record<string, unknown> | null
): string | undefined {
   if (status === 401) return unauthorizedCode(wwwAuthenticate, payload);
   if (status === 403) return forbiddenCode(payload?.['error']);
   return (status === 500 || status === 503) && !payload
      ? 'upstream_gateway_error'
      : undefined;
}

function unauthorizedCode(
   wwwAuthenticate: string | null,
   payload: Record<string, unknown> | null
): string | undefined {
   if (/^bearer\b/i.test(wwwAuthenticate ?? '')) {
      return /\berror="invalid_token"/i.test(wwwAuthenticate ?? '')
         ? 'upstream_token_invalid'
         : 'upstream_token_missing';
   }
   return payload ? undefined : 'upstream_auth_rejected';
}

function forbiddenCode(error: unknown): string | undefined {
   if (typeof error !== 'string') return undefined;
   if (REQUIRED_SCOPES_ERROR.test(error)) return 'upstream_scope_forbidden';
   return AUDIENCE_ERRORS.has(error)
      ? 'upstream_audience_forbidden'
      : undefined;
}
