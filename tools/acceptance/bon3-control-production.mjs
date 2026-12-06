import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';

const baseUrl = requiredUrl(
   process.env.ACCEPTANCE_BASE_URL ?? 'http://127.0.0.1:4301'
);
const portal = required('ACCEPTANCE_PORTAL');
const locale = process.env.ACCEPTANCE_LOCALE ?? 'fa';
const page = process.env.ACCEPTANCE_PAGE ?? 'dashboard';
const jar = new Map();
let otpInput;
let otpLines;
let nextDeliveryAt = 0;

try {
   await checkPublicRuntime();
   await checkLoginWhenConfigured();
   await checkMutatingIdentityFlowsWhenExplicitlyEnabled();
} finally {
   otpInput?.close();
}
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
   const username = process.env.ACCEPTANCE_LOGIN_USERNAME;
   const password = process.env.ACCEPTANCE_LOGIN_PASSWORD;
   if (!username && !password) return undefined;
   if (!username || !password) {
      throw new Error(
         'ACCEPTANCE_LOGIN_USERNAME and ACCEPTANCE_LOGIN_PASSWORD must be set together'
      );
   }

   const started = await requestDelivery('/api/auth/portal/start', {
      portal,
      body: { username, password }
   });
   assertChallenge(started, 'login start');
   await resendWhenConfigured('/api/auth/portal/resend-otp');

   const otp = await readOtp('ACCEPTANCE_LOGIN_OTP');
   if (!otp) {
      process.stdout.write(
         'Login challenge started. Use ACCEPTANCE_LOGIN_OTP=stdin on a new run to verify the delivered code.\n'
      );
      return undefined;
   }

   const verified = await expectStatus('/api/auth/portal/verify-otp', 201, {
      method: 'POST',
      body: { otp }
   });
   assertNoSensitiveAuthState(verified, 'login verify');
   const completion = assertData(verified, 'login verify');
   if (completion.passwordChangeRequired)
      throw new Error(
         'The acceptance login account requires a permanent password'
      );
   if (completion.ok !== true || Object.keys(completion).length !== 1)
      throw new Error(
         'login verify must return only the successful acknowledgement'
      );
   const me = await expectStatus('/api/auth/portal/me', 200);
   const identity = assertData(me, 'portal me');
   if (identity.portalName !== portal)
      throw new Error('portal me returned a different session portal');
   if (!['registered', 'verified'].includes(identity.kyc_level)) {
      throw new Error('portal me returned an unsupported kyc_level');
   }
   const csrf = jar.get('b3_csrf');
   if (!csrf) throw new Error('authenticated session did not set b3_csrf');
   await expectStatus('/api/auth/portal/refresh', 201, {
      method: 'POST',
      csrf
   });
   await expectStatus('/api/auth/portal/logout', 403, { method: 'POST', portal });
   await expectStatus('/api/auth/portal/logout', 401, {
      method: 'POST',
      portal: portal === 'other-portal' ? 'second-portal' : 'other-portal',
      csrf: jar.get('b3_csrf') ?? csrf
   });
   await expectStatus('/api/auth/portal/logout', 201, {
      method: 'POST',
      portal,
      csrf: jar.get('b3_csrf') ?? csrf
   });
   await expectStatus('/api/auth/portal/me', 401);
}

async function checkMutatingIdentityFlowsWhenExplicitlyEnabled() {
   if (process.env.ACCEPTANCE_ENABLE_MUTATING_AUTH !== 'true') return undefined;
   const username = required('ACCEPTANCE_TEST_USERNAME');
   const phone = required('ACCEPTANCE_TEST_PHONE');
   const nationalCode = required('ACCEPTANCE_TEST_NATIONAL_CODE');
   const password = required('ACCEPTANCE_TEST_PASSWORD');

   const registration = await requestDelivery('/api/auth/portal/register', {
      portal,
      body: {
         username,
         phone,
         nationalCode,
         password,
         passwordConfirmation: password
      }
   });
   assertChallenge(registration, 'registration start');
   await resendWhenConfigured('/api/auth/portal/register/resend');
   const registrationOtp = await readOtp('ACCEPTANCE_REGISTER_OTP');
   if (registrationOtp) {
      await expectStatus('/api/auth/portal/register/verify', 201, {
         method: 'POST',
         body: { otp: registrationOtp }
      });
   }

   const reset = await requestDelivery(
      '/api/auth/portal/password-reset/start',
      {
         portal,
         body: { phone, nationalCode }
      }
   );
   assertChallenge(reset, 'password-reset start');
   await resendWhenConfigured('/api/auth/portal/password-reset/resend');
   const resetOtp = await readOtp('ACCEPTANCE_RESET_OTP');
   if (resetOtp) {
      const verified = await expectStatus(
         '/api/auth/portal/password-reset/verify',
         201,
         {
            method: 'POST',
            body: { otp: resetOtp }
         }
      );
      assertNoSensitiveAuthState(verified, 'password-reset verify');
      await expectStatus('/api/auth/portal/password-reset/complete', 201, {
         method: 'POST',
         body: { password: required('ACCEPTANCE_NEW_PASSWORD') }
      });
   }
}

async function resendWhenConfigured(path) {
   if (process.env.ACCEPTANCE_TEST_RESEND === 'true') {
      await requestDelivery(path);
   }
}

async function requestDelivery(path, options = {}) {
   // All Bon3 challenge types share the same 30-second per-number cooldown.
   const remaining = nextDeliveryAt - Date.now();
   if (remaining > 0) await delay(remaining);
   const response = await expectStatus(path, 201, {
      ...options,
      method: 'POST'
   });
   nextDeliveryAt = Date.now() + 31_000;
   return response;
}

function assertChallenge(response, label) {
   assertNoSensitiveAuthState(response, label);
   if (assertData(response, label).otpLength !== 5)
      throw new Error(`${label} did not announce five-digit OTPs`);
}

async function readOtp(name) {
   let otp = process.env[name];
   if (otp === 'stdin') {
      if (!otpInput) {
         // Consume each SMS separately. Keep typed digits out of terminal logs.
         otpInput = createInterface({
            input: process.stdin,
            output: new Writable({
               write(_chunk, _encoding, done) {
                  done();
               }
            }),
            terminal: Boolean(process.stdin.isTTY)
         });
         otpLines = otpInput[Symbol.asyncIterator]();
      }
      process.stderr.write(`Enter the current five-digit SMS for ${name}:\n`);
      const next = await otpLines.next();
      if (next.done) throw new Error(`No code was supplied for ${name}`);
      otp = next.value.trim();
   }
   if (otp !== undefined && !/^\d{5}$/.test(otp))
      throw new Error(`${name} must contain five digits`);
   return otp;
}

async function expectStatus(path, expected, options = {}) {
   const headers = {
      accept: 'application/json',
      'x-request-id': crypto.randomUUID(),
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.portal ? { 'x-bon3-portal': options.portal } : {}),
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
         throw new Error(
            `${path}: unexpected ${name}: ${value ?? '<missing>'}`
         );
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
