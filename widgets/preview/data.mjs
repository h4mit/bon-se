import { readFile } from 'node:fs/promises';
import { createBankHandler, openBankDatabase } from '../../mocks/bank.mjs';
import { enrollClubMember } from '../../mocks/club.mjs';
import {
   ApiError,
   authLimiter,
   checkOrigin,
   readJson,
   respond
} from '../../mocks/http.mjs';
import { login, register } from '../../mocks/identity.mjs';
import { seedHoldings } from '../../mocks/ledger.mjs';
import { endSession, startSession } from '../../mocks/sessions.mjs';
import { demoGateway } from '../demo/gateway.mjs';
import { portals } from '../demo/portals.mjs';

const sample = {
   id: 'preview-sample',
   name: 'مشتری نمونه',
   phone: '00000000000'
};
const local = { headers: {}, socket: {} };
const loopback = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);

function checkRequest(req) {
   if (!loopback.has(req.socket.remoteAddress))
      throw new ApiError(403, 'local_only');
   checkOrigin(req);
   if (req.method !== 'GET' && !req.headers.origin)
      throw new ApiError(403, 'csrf');
}

function sessionHeaders(session) {
   return {
      cookie: session.cookies[0].split(';')[0],
      'x-csrf-token': session.body.csrfToken
   };
}

async function verifyCredentials(db, operation, body) {
   const session = await operation(db, local, body);
   endSession(db, { ...local, headers: sessionHeaders(session) }, 'bon3-bank');
   return { user: session.body.user };
}

async function seedCredentials(db, env) {
   const phone = env.WIDGET_PREVIEW_PHONE;
   const file = env.WIDGET_PREVIEW_PASSWORD_FILE;
   if (!phone && !file) return;
   if (!phone || !file)
      throw new Error('Configure both preview credential settings');
   const password = (await readFile(file, 'utf8')).replace(/\r?\n$/, '');
   await verifyCredentials(db, register, {
      phone,
      password,
      name: 'کاربر دمو'
   });
}

function sampleGateway(db, portal) {
   const releases = Object.fromEntries(
      portal.widgetKeys.map(key => [key, { widgetId: key }])
   );
   return demoGateway(db, createBankHandler(db, portal.id), releases, portal);
}

export async function createPreviewData(env = process.env) {
   const portfolio = openBankDatabase(':memory:');
   const credentials = openBankDatabase(':memory:');
   const close = () => {
      portfolio.close();
      credentials.close();
   };
   try {
      portfolio
         .prepare("INSERT INTO users VALUES (?, ?, ?, X'', X'')")
         .run(sample.id, sample.phone, sample.name);
      seedHoldings(portfolio, sample.id);
      enrollClubMember(portfolio, sample.phone);
      await seedCredentials(credentials, env);
   } catch (error) {
      close();
      throw error;
   }
   const limit = authLimiter();
   const gateways = new Map(
      portals.map(portal => [portal.id, sampleGateway(portfolio, portal)])
   );

   async function api(req, res, widget, path) {
      try {
         checkRequest(req);
         const key = widget?.key;
         if (key === 'auth') {
            const signup = path === '/demo-api/auth/register';
            if (
               req.method !== 'POST' ||
               (!signup && path !== '/demo-api/auth/login')
            )
               throw new ApiError(403, 'widget_access_denied');
            limit(req.socket.remoteAddress);
            const result = await verifyCredentials(
               credentials,
               signup ? register : login,
               await readJson(req)
            );
            return respond(res, signup ? 201 : 200, result);
         }
         const prefix = '/preview-api/' + key + '/';
         const portal = portals.find(item => item.widgetKeys.includes(key));
         if (!portal || !path.startsWith(prefix))
            throw new ApiError(403, 'widget_access_denied');
         const route = path.slice(prefix.length);
         if (
            key === 'profile' &&
            route === 'sign-out' &&
            req.method === 'POST'
         ) {
            await readJson(req);
            return respond(res, 204);
         }
         const session = startSession(portfolio, local, sample, portal.id);
         const request = {
            method: req.method,
            url: path,
            socket: req.socket,
            headers: {
               ...req.headers,
               ...sessionHeaders(session),
               'x-bon3-widget': key
            },
            [Symbol.asyncIterator]: () => req[Symbol.asyncIterator]()
         };
         try {
            return await gateways.get(portal.id)(request, res, route);
         } finally {
            endSession(portfolio, request, portal.id);
         }
      } catch (error) {
         if (error instanceof ApiError)
            return respond(res, error.status, { error: error.message });
         return respond(res, 500, { error: 'preview_unavailable' });
      }
   }
   return { api, close };
}
