import {
   ApiError,
   authLimiter,
   checkOrigin,
   readJson,
   respond
} from './http.mjs';
import { login, register } from './identity.mjs';
import { endSession, sessionFor } from './sessions.mjs';
import { specialtyRoute } from './specialty-routes.mjs';
import {
   accounts,
   cards,
   freezeCard,
   spending,
   transactions
} from './ledger.mjs';

export { openBankDatabase } from './database.mjs';
export { sessionFor as readBankSession } from './sessions.mjs';

const lists = new Map(
   Object.entries({ accounts, cards, transactions, spending })
);

async function serve(db, req, res, route, limitAuth, portalId) {
   if (req.method !== 'GET') checkOrigin(req);
   if (
      req.method === 'POST' &&
      ['auth/register', 'auth/login'].includes(route)
   ) {
      limitAuth(req.socket.remoteAddress);
      const signup = route === 'auth/register';
      const result = await (signup ? register : login)(
         db,
         req,
         await readJson(req),
         portalId
      );
      res.setHeader('Set-Cookie', result.cookies);
      return respond(res, signup ? 201 : 200, result.body);
   }
   const session = sessionFor(db, req, portalId);
   if (route === 'auth/me' && req.method === 'GET')
      return respond(res, 200, session);
   if (!session.user) throw new ApiError(401, 'unauthenticated');
   if (
      req.method !== 'GET' &&
      req.headers['x-csrf-token'] !== session.csrfToken
   ) {
      throw new ApiError(403, 'csrf');
   }
   if (route === 'auth/logout' && req.method === 'POST') {
      res.setHeader('Set-Cookie', endSession(db, req, portalId));
      return respond(res, 204);
   }
   if (req.method === 'GET' && lists.has(route)) {
      return respond(res, 200, {
         [route]: lists.get(route)(db, session.user.id)
      });
   }
   if (req.method === 'PATCH' && /^cards\/[\w-]+$/.test(route)) {
      const { frozen } = await readJson(req);
      if (typeof frozen !== 'boolean') throw new ApiError(400, 'invalid_input');
      const card = freezeCard(db, session.user.id, route.slice(6), frozen);
      if (!card) throw new ApiError(404, 'not_found');
      return respond(res, 200, { card });
   }
   return specialtyRoute(db, session.user.id, portalId, req, res, route);
}

export function createBankHandler(db, portalId = 'bon3-bank') {
   const limitAuth = authLimiter();
   return async (req, res) => {
      const path = req.url.split('?', 1)[0];
      if (!path.startsWith('/demo-api/')) return false;
      try {
         await serve(
            db,
            req,
            res,
            path.slice('/demo-api/'.length),
            limitAuth,
            portalId
         );
      } catch (error) {
         const failure =
            error instanceof ApiError
               ? error
               : new ApiError(500, 'internal_error');
         respond(res, failure.status, { error: failure.message });
      }
      return true;
   };
}
