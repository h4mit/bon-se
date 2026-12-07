import { readBankSession } from '../../mocks/bank.mjs';
import { respond } from '../../mocks/http.mjs';
import { pages, portalId, portalMenus } from './catalog.mjs';
import { authConfig, portalConfig, renderPage } from './portal-config.mjs';

const gatewayPath = '/api/bon3-bank-demo/1/';
const readOwners = new Map([
   ['accounts', 'accounts'],
   ['transactions', 'activity'],
   ['spending', 'spending'],
   ['cards', 'cards'],
   ['profile', 'profile']
]);

function widgetFor(method, route) {
   if (method === 'GET') return readOwners.get(route);
   if (method === 'PATCH' && /^cards\/[\w-]+$/.test(route)) return 'cards';
   if (method === 'POST' && route === 'sign-out') return 'profile';
   return undefined;
}

async function forward(bank, req, res, route) {
   const original = req.url;
   try {
      req.url = '/demo-api/' + route;
      await bank(req, res);
   } finally {
      req.url = original;
   }
}

export function portalApi(db, bank, releases) {
   async function gateway(req, res, route) {
      const widget = req.headers['x-bon3-widget'];
      const owner = widgetFor(req.method, route);
      const release = owner && releases[owner];
      if (!release || widget !== release.widgetId) {
         return respond(res, 403, { error: 'widget_access_denied' });
      }
      if (route === 'profile') {
         const { user } = readBankSession(db, req);
         return user
            ? respond(res, 200, {
                 name: user.name,
                 phone: user.phone.slice(0, 4) + '••••' + user.phone.slice(-3)
              })
            : respond(res, 401, { error: 'unauthenticated' });
      }
      return forward(
         bank,
         req,
         res,
         route === 'sign-out' ? 'auth/logout' : route
      );
   }
   return async (req, res, path) => {
      const get = req.method === 'GET';
      if (path.startsWith(gatewayPath))
         return gateway(req, res, path.slice(gatewayPath.length));
      if (path === '/api/portal/domain-context' && get)
         return respond(res, 200, { portalName: portalId, locale: 'fa' });
      if (path === '/api/portal/bon3-bank/service-category' && get) {
         return readBankSession(db, req).user
            ? respond(res, 200, [])
            : respond(res, 401, { error: 'unauthenticated' });
      }
      if (path === '/api/auth/portal/me' && get) {
         const { user } = readBankSession(db, req);
         return user
            ? respond(res, 200, {
                 portalName: portalId,
                 phone: user.phone,
                 roles: ['customer'],
                 kyc_level: 'registered',
                 permissions: {},
                 attributes: { name: user.name }
              })
            : respond(res, 401, { error: 'unauthenticated' });
      }
      if (path === '/api/auth/portal/refresh')
         return respond(res, 401, { error: 'unauthenticated' });
      if (
         ['/api/auth/logout', '/api/auth/portal/logout'].includes(path) &&
         req.method === 'POST'
      )
         return forward(bank, req, res, 'auth/logout');
      if (path === '/api/auth/portal/theme' && get)
         return respond(res, 200, null);
      const match = path.match(/^\/api\/(fa|en)\/bon3-bank\/(.+)$/);
      if (!get || !match) return respond(res, 404, { error: 'not_found' });
      const [, lang, endpoint] = match;
      const channel = req.headers['x-bon3-channel'];
      if (endpoint === 'context')
         return respond(res, 200, {
            portalName: portalId,
            locale: lang,
            authenticationRequired: true,
            channel: ['android', 'ios', 'pwa'].includes(channel)
               ? channel
               : 'web'
         });
      if (endpoint === 'auth-config')
         return respond(res, 200, authConfig(lang, releases.auth));
      if (endpoint === 'config') return respond(res, 200, portalConfig(lang));
      if (!readBankSession(db, req).user)
         return respond(res, 401, { error: 'unauthenticated' });
      if (endpoint === 'menus') return respond(res, 200, portalMenus(lang));
      const page = pages.find(
         candidate => endpoint === 'pages/' + candidate.key + '/rendered'
      );
      return page
         ? respond(res, 200, renderPage(page, releases, lang))
         : respond(res, 404, { error: 'not_found' });
   };
}
