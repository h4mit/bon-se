import { normalizeProxyBusinessError } from '../helper/proxy-business-response';

const HTML_BODY = '<html><body>401 Authorization Required</body></html>';

function normalize(
   status: number,
   wwwAuthenticate: string | null,
   body: string,
   contentType = 'text/html'
) {
   return normalizeProxyBusinessError({
      body: Buffer.from(body),
      contentType,
      upstreamStatus: status,
      wwwAuthenticate,
      path: '/api/accounts/v1/accounts/find',
      method: 'GET',
      requestId: 'control-request-1',
      upstreamRequestId: 'upstream-request-1'
   });
}

function normalizeJson(status: number, body: unknown) {
   return normalize(status, null, JSON.stringify(body), 'application/json');
}

describe('APISIX openid-connect errors', () => {
   it('reports an invalid token without exposing the library description', () => {
      const error = normalize(
         401,
         'Bearer realm="apisix", error="invalid_token", error_description="jwt secret detail"',
         HTML_BODY
      );

      expect(error).toMatchObject({
         success: false,
         statusCode: 401,
         code: 'upstream_token_invalid',
         details: {
            source: 'proxy',
            upstream: {
               statusCode: 401,
               requestId: 'upstream-request-1',
               code: 'upstream_token_invalid'
            }
         },
         meta: { requestId: 'control-request-1' }
      });
      expect(error?.message.fa).toBeTruthy();
      expect(JSON.stringify(error)).not.toContain('jwt secret detail');
   });

   it('reports a missing token from a bearer challenge without an error', () => {
      expect(normalize(401, 'Bearer realm="apisix"', HTML_BODY)?.code).toBe(
         'upstream_token_missing'
      );
   });

   it('reports a 401 without a challenge or JSON body', () => {
      expect(normalize(401, null, HTML_BODY)?.code).toBe(
         'upstream_auth_rejected'
      );
      expect(normalize(401, null, '')?.code).toBe('upstream_auth_rejected');
   });

   it.each([
      ['required scopes read, write not present', 'upstream_scope_forbidden'],
      ['required scopes not present', 'upstream_scope_forbidden'],
      ['required audience claim not present', 'upstream_audience_forbidden'],
      ['mismatched audience', 'upstream_audience_forbidden']
   ])('maps the 403 %s', (error, code) => {
      expect(normalizeJson(403, { error })?.code).toBe(code);
   });

   it.each([500, 503])('reports a %i with the gateway default body', status => {
      expect(normalize(status, null, HTML_BODY)?.code).toBe(
         'upstream_gateway_error'
      );
   });

   it('keeps a structured service error ahead of the gateway mapping', () => {
      const error = normalize(
         401,
         'Bearer realm="accounts"',
         JSON.stringify({
            success: false,
            error: {
               code: 'ACCOUNT_LOCKED',
               message: { fa: 'حساب مسدود است.', en: 'Account locked.' }
            }
         }),
         'application/json'
      );

      expect(error?.code).toBe('ACCOUNT_LOCKED');
   });

   it('leaves other service responses unchanged', () => {
      expect(normalizeJson(401, { message: 'expired' })).toBeNull();
      expect(normalizeJson(403, { error: 'account_blocked' })).toBeNull();
      expect(normalizeJson(500, { message: 'failed' })).toBeNull();
      expect(normalize(404, null, HTML_BODY)).toBeNull();
      expect(normalize(200, null, HTML_BODY)).toBeNull();
   });
});
