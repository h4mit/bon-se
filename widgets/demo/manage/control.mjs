import { readFile } from 'node:fs/promises';

export async function connectControl() {
   const origin = new URL(
      process.env.BON3_CONTROL_URL || 'http://127.0.0.1:4301'
   );
   if (
      !['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname) ||
      !['http:', 'https:'].includes(origin.protocol) ||
      origin.username ||
      origin.password ||
      origin.pathname !== '/' ||
      origin.search ||
      origin.hash
   ) {
      throw new Error('BON3_CONTROL_URL must be a local Control API origin.');
   }
   const phone = process.env.BON3_CONTROL_PHONE;
   const file = process.env.BON3_CONTROL_PASSWORD_FILE;
   if (!phone || !file)
      throw new Error('Set BON3_CONTROL_PHONE and BON3_CONTROL_PASSWORD_FILE.');
   const cookies = new Map();
   async function request(method, path, payload, optional = false) {
      const headers = { origin: origin.origin };
      if (cookies.size)
         headers.cookie = Array.from(
            cookies,
            ([key, value]) => key + '=' + value
         ).join('; ');
      if (cookies.has('b3_csrf'))
         headers['x-csrf-token'] = decodeURIComponent(cookies.get('b3_csrf'));
      const body =
         payload instanceof FormData ? payload : JSON.stringify(payload);
      if (body && !(body instanceof FormData))
         headers['content-type'] = 'application/json';
      const response = await fetch(origin.origin + '/api/' + path, {
         method,
         headers,
         body,
         redirect: 'error'
      });
      for (const cookie of response.headers.getSetCookie()) {
         const pair = cookie.split(';', 1)[0],
            equals = pair.indexOf('=');
         if (equals > 0)
            cookies.set(pair.slice(0, equals), pair.slice(equals + 1));
      }
      if (optional && response.status === 404) return null;
      const result = await response.json().catch(() => null);
      if (!response.ok)
         throw new Error(
            method +
               ' ' +
               path +
               ' HTTP ' +
               response.status +
               ' ' +
               (result?.error?.code ?? result?.message?.en ?? '')
         );
      return result?.data ?? result;
   }
   await request('POST', 'auth/control/login', {
      phone,
      password: (await readFile(file, 'utf8')).trimEnd()
   });
   return request;
}
