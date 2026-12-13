import { readBankSession } from '../../mocks/bank.mjs';
import { respond } from '../../mocks/http.mjs';

const readers = new Map([
   ['accounts', 'accounts'],
   ['transactions', 'activity'],
   ['spending', 'spending'],
   ['cards', 'cards'],
   ['profile', 'profile'],
   ['pockets', 'pockets'],
   ['pulse', 'pulse'],
   ['membership', 'membership'],
   ['privileges', 'privileges']
]);

function widgetFor(method, route) {
   if (method === 'GET') return readers.get(route);
   if (route === 'sign-out' && method === 'POST') return 'profile';
   const match = route.match(/^(cards|pockets|privileges)\/[\w-]+$/);
   if (match && method === (match[1] === 'privileges' ? 'POST' : 'PATCH'))
      return match[1];
   return undefined;
}

export function demoGateway(db, bank, releases, portal) {
   return async (req, res, route) => {
      const key = widgetFor(req.method, route);
      const release = portal.widgetKeys.includes(key) && releases[key];
      if (!release || req.headers['x-bon3-widget'] !== release.widgetId)
         return respond(res, 403, { error: 'widget_access_denied' });
      if (route === 'profile') {
         const { user } = readBankSession(db, req, portal.id);
         if (!user) return respond(res, 401, { error: 'unauthenticated' });
         return respond(res, 200, {
            name: user.name,
            phone: user.phone.slice(0, 4) + '••••' + user.phone.slice(-3)
         });
      }
      const original = req.url;
      try {
         req.url =
            '/demo-api/' + (route === 'sign-out' ? 'auth/logout' : route);
         return await bank(req, res);
      } finally {
         req.url = original;
      }
   };
}
