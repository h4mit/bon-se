const baseUrl = requiredUrl(
   process.env.ACCEPTANCE_BASE_URL ?? 'http://127.0.0.1:4301'
);
const jar = new Map();
export async function expectStatus(path, expected, options = {}) {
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
   const matches =
      typeof expected === 'number'
         ? response.status === expected
         : Object.hasOwn(expected, response.status) &&
           expected[response.status] === payload?.code;
   if (!matches) {
      const code =
         payload && typeof payload === 'object' && 'code' in payload
            ? ` code=${String(payload.code)}`
            : '';
      throw new Error(
         `${options.method ?? 'GET'} ${path}: expected ${JSON.stringify(expected)}, received ${response.status}${code}`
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

export function assertData(payload, label) {
   if (!payload || typeof payload !== 'object') {
      throw new Error(`${label} did not return a JSON object`);
   }
   const data = 'data' in payload ? payload.data : payload;
   if (!data || typeof data !== 'object') {
      throw new Error(`${label} did not return an object payload`);
   }
   return data;
}

export function assertNoSensitiveAuthState(payload, label) {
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

export function required(name) {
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

export function csrfCookie() {
   return jar.get('b3_csrf');
}
