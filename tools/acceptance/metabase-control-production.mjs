const baseUrl = requiredUrl(
   process.env.ACCEPTANCE_BASE_URL ?? 'http://127.0.0.1:4301'
);
const portal = process.env.ACCEPTANCE_PORTAL ?? 'metabank';
const locale = process.env.ACCEPTANCE_LOCALE ?? 'fa';
const page = process.env.ACCEPTANCE_PAGE ?? 'dashboard';
const jar = new Map();

await checkPublicRuntime();
await checkLoginWhenConfigured();
await checkMutatingIdentityFlowsWhenExplicitlyEnabled();
process.stdout.write('Production acceptance checks passed.\n');

async function checkPublicRuntime() {
   await expectStatus('/api/healthz', 200, { securityHeaders: true });
   await expectStatus('/api/readyz', 200);
   const config = await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/config`,
      200
   );
   assertData(config, 'runtime config');
   const authConfig = await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/auth-config`,
      200
   );
   assertData(authConfig, 'auth config');
   const rendered = await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/pages/${encodeURIComponent(page)}/rendered`,
      200
   );
   assertData(rendered, 'rendered page');
   await expectStatus(
      `/api/${encodeURIComponent(locale)}/${encodeURIComponent(portal)}/pages/${encodeURIComponent(page)}/rendered?preview=true`,
      403
   );
}

async function checkLoginWhenConfigured() {
   const phone = process.env.ACCEPTANCE_LOGIN_PHONE;
   const password = process.env.ACCEPTANCE_LOGIN_PASSWORD;
   if (!phone && !password) return;
   if (!phone || !password) {
      throw new Error(
         'ACCEPTANCE_LOGIN_PHONE and ACCEPTANCE_LOGIN_PASSWORD must be set together'
      );
   }

   const started = await expectStatus('/api/auth/portal/start', 201, {
      method: 'POST',
      portal,
      body: { phone, password }
   });
   assertNoSensitiveAuthState(started, 'login start');
   if (process.env.ACCEPTANCE_TEST_RESEND === 'true') {
      await expectStatus('/api/auth/portal/resend-otp', 201, {
         method: 'POST'
      });
   }

   const otp = process.env.ACCEPTANCE_LOGIN_OTP;
   if (!otp) {
      process.stdout.write(
         'Login challenge started; set ACCEPTANCE_LOGIN_OTP to continue verify/me/refresh/logout.\n'
      );
      return;
   }

   await expectStatus('/api/auth/portal/verify-otp', 201, {
      method: 'POST',
      body: { otp }
   });
   const me = await expectStatus('/api/auth/portal/me', 200);
   const identity = assertData(me, 'portal me');
   if (!['registered', 'verified'].includes(identity.kyc_level)) {
      throw new Error('portal me returned an unsupported kyc_level');
   }
   const csrf = jar.get('mb_csrf');
   if (!csrf) throw new Error('authenticated session did not set mb_csrf');
   await expectStatus('/api/auth/portal/refresh', 201, {
      method: 'POST',
      csrf
   });
   await expectStatus('/api/auth/logout', 201, {
      method: 'POST',
      csrf: jar.get('mb_csrf') ?? csrf
   });
}

async function checkMutatingIdentityFlowsWhenExplicitlyEnabled() {
   if (process.env.ACCEPTANCE_ENABLE_MUTATING_AUTH !== 'true') return;
   const phone = required('ACCEPTANCE_TEST_PHONE');
   const nationalCode = required('ACCEPTANCE_TEST_NATIONAL_CODE');
   const password = required('ACCEPTANCE_TEST_PASSWORD');

   const registration = await expectStatus('/api/auth/portal/register', 201, {
      method: 'POST',
      portal,
      body: {
         phone,
         nationalCode,
         password,
         passwordConfirmation: password
      }
   });
   assertNoSensitiveAuthState(registration, 'registration start');
   if (process.env.ACCEPTANCE_TEST_RESEND === 'true') {
      await expectStatus('/api/auth/portal/register/resend', 201, {
         method: 'POST'
      });
   }
   if (process.env.ACCEPTANCE_REGISTER_OTP) {
      await expectStatus('/api/auth/portal/register/verify', 201, {
         method: 'POST',
         body: { otp: process.env.ACCEPTANCE_REGISTER_OTP }
      });
   }

   const reset = await expectStatus(
      '/api/auth/portal/password-reset/start',
      201,
      {
         method: 'POST',
         portal,
         body: { phone, nationalCode }
      }
   );
   assertNoSensitiveAuthState(reset, 'password-reset start');
   if (process.env.ACCEPTANCE_TEST_RESEND === 'true') {
      await expectStatus('/api/auth/portal/password-reset/resend', 201, {
         method: 'POST'
      });
   }
   if (process.env.ACCEPTANCE_RESET_OTP) {
      await expectStatus('/api/auth/portal/password-reset/verify', 201, {
         method: 'POST',
         body: { otp: process.env.ACCEPTANCE_RESET_OTP }
      });
      await expectStatus('/api/auth/portal/password-reset/complete', 201, {
         method: 'POST',
         body: { password: required('ACCEPTANCE_NEW_PASSWORD') }
      });
   }
}

async function expectStatus(path, expected, options = {}) {
   const headers = {
      accept: 'application/json',
      'x-request-id': crypto.randomUUID(),
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.portal ? { 'x-metabase-portal': options.portal } : {}),
      ...(options.csrf ? { 'x-csrf-token': options.csrf } : {}),
      ...(jar.size ? { cookie: cookieHeader() } : {})
   };
   const response = await fetch(new URL(path, baseUrl), {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      redirect: 'manual'
   });
   storeCookies(response.headers);
   if (options.securityHeaders) assertSecurityHeaders(path, response.headers);
   const contentType = response.headers.get('content-type') ?? '';
   const payload = contentType.includes('application/json')
      ? await response.json()
      : await response.text();
   if (response.status !== expected) {
      const code =
         payload && typeof payload === 'object' && 'code' in payload
            ? ` code=${String(payload.code)}`
            : '';
      throw new Error(
         `${options.method ?? 'GET'} ${path}: expected ${expected}, received ${response.status}${code}`
      );
   }
   return payload;
}

function storeCookies(headers) {
   const values =
      typeof headers.getSetCookie === 'function'
         ? headers.getSetCookie()
         : [headers.get('set-cookie')].filter(Boolean);
   for (const value of values) {
      const [pair] = value.split(';', 1);
      const separator = pair.indexOf('=');
      if (separator < 1) continue;
      const name = pair.slice(0, separator);
      const cookieValue = pair.slice(separator + 1);
      if (cookieValue) jar.set(name, cookieValue);
      else jar.delete(name);
   }
}

// Pentest findings: API responses must not be embeddable cross-origin
// (CORP) and must not be frameable by a foreign origin (clickjacking).
function assertSecurityHeaders(path, headers) {
   const expected = [
      ['cross-origin-resource-policy', value => value === 'same-origin'],
      ['x-frame-options', value => value?.toUpperCase() === 'SAMEORIGIN'],
      [
         'content-security-policy',
         value => /(?:^|;)\s*frame-ancestors 'self'\s*(?:;|$)/.test(value ?? '')
      ]
   ];
   for (const [name, valid] of expected) {
      const value = headers.get(name);
      if (!valid(value)) {
         throw new Error(`${path}: unexpected ${name}: ${value ?? '<missing>'}`);
      }
   }
}

function cookieHeader() {
   return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

function assertData(payload, label) {
   if (!payload || typeof payload !== 'object') {
      throw new Error(`${label} did not return a JSON object`);
   }
   const data = 'data' in payload ? payload.data : payload;
   if (!data || typeof data !== 'object') {
      throw new Error(`${label} did not return an object payload`);
   }
   return data;
}

function assertNoSensitiveAuthState(payload, label) {
   const serialized = JSON.stringify(payload);
   for (const forbidden of [
      'challenge_id',
      'challengeId',
      'access_token',
      'refresh_token',
      'reset_token'
   ]) {
      if (serialized.includes(forbidden)) {
         throw new Error(`${label} exposed ${forbidden} to the client`);
      }
   }
}

function required(name) {
   const value = process.env[name]?.trim();
   if (!value) throw new Error(`${name} is required`);
   return value;
}

function requiredUrl(value) {
   const url = new URL(value);
   if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('ACCEPTANCE_BASE_URL must use HTTP(S)');
   }
   return url;
}
