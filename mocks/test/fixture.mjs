import { once } from 'node:events';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { openBankDatabase, createBankHandler } from '../bank.mjs';

export function persona(index = 1) {
   return {
      name: `کاربر نمونه ${index}`,
      phone: `0900${String(index).padStart(7, '0')}`,
      password: randomBytes(15).toString('base64url')
   };
}

export async function fixture(
   t,
   filename = ':memory:',
   portalId = 'bon3-bank'
) {
   const db = openBankDatabase(filename);
   const handler = createBankHandler(db, portalId);
   const server = createServer(async (req, res) => {
      if (!(await handler(req, res))) {
         res.writeHead(404);
         res.end();
      }
   });
   server.listen(0, '127.0.0.1');
   await once(server, 'listening');
   t.after(async () => {
      const closed = once(server, 'close');
      server.close();
      await closed;
      db.close();
   });
   const base = `http://127.0.0.1:${server.address().port}/demo-api/`;
   const call = (path, method = 'GET', body, session, extra = {}) =>
      fetch(base + path, {
         method,
         headers: {
            ...(body === undefined
               ? {}
               : { 'Content-Type': 'application/json' }),
            ...(session
               ? { Cookie: session.cookie, 'X-CSRF-Token': session.csrfToken }
               : {}),
            ...extra
         },
         body: body === undefined ? undefined : JSON.stringify(body)
      });
   const authenticate = async (path, identity) => {
      const res = await call(path, 'POST', identity);
      const { csrfToken, user } = await res.json();
      const cookies = res.headers.getSetCookie();
      return {
         status: res.status,
         cookies,
         user,
         csrfToken,
         cookie: cookies.map(raw => raw.split(';')[0]).join('; ')
      };
   };
   return {
      db,
      call,
      signup: identity => authenticate('auth/register', identity),
      login: identity => authenticate('auth/login', identity)
   };
}
