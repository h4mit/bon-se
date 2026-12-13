import { readBankSession } from '../../mocks/bank.mjs';
import { respond } from '../../mocks/http.mjs';
import { demoGateway } from './gateway.mjs';
import { portalMenus } from './portals.mjs';
import { authConfig, portalConfig, renderPage } from './portal-config.mjs';

const gatewayPath = '/api/bon3-bank-demo/1/';
const unauthorized = res => respond(res, 401, { error: 'unauthenticated' });

export function portalApi(db, bank, releases, portal) {
   const gateway = demoGateway(db, bank, releases, portal);
   return async (req, res, path) => {
      const get = req.method === 'GET';
      if (path.startsWith(gatewayPath))
         return gateway(req, res, path.slice(gatewayPath.length));
      if (path === '/api/portal/domain-context' && get)
         return respond(res, 200, { portalName: portal.id, locale: 'fa' });
      const session = () => readBankSession(db, req, portal.id).user;
      if (path === '/api/portal/' + portal.id + '/service-category' && get)
         return session() ? respond(res, 200, []) : unauthorized(res);
      if (path === '/api/auth/portal/me' && get) {
         const user = session();
         return user
            ? respond(res, 200, {
                 portalName: portal.id,
                 phone: user.phone,
                 roles: portal.registration
                    ? ['customer']
                    : ['customer', 'vip'],
                 kyc_level: 'registered',
                 permissions: {},
                 attributes: { name: user.name }
              })
            : unauthorized(res);
      }
      if (path === '/api/auth/portal/refresh') return unauthorized(res);
      if (
         ['/api/auth/logout', '/api/auth/portal/logout'].includes(path) &&
         req.method === 'POST'
      ) {
         req.url = '/demo-api/auth/logout';
         return bank(req, res);
      }
      if (path === '/api/auth/portal/theme' && get)
         return respond(res, 200, null);
      const match = path.match(/^\/api\/(fa|en)\/([a-z0-9-]+)\/(.+)$/);
      if (!get || !match || match[2] !== portal.id)
         return respond(res, 404, { error: 'not_found' });
      const [, lang, , endpoint] = match;
      if (endpoint === 'context') {
         const channel = req.headers['x-bon3-channel'];
         return respond(res, 200, {
            portalName: portal.id,
            locale: lang,
            authenticationRequired: true,
            channel: ['android', 'ios', 'pwa'].includes(channel)
               ? channel
               : 'web'
         });
      }
      if (endpoint === 'auth-config')
         return respond(res, 200, authConfig(portal, lang, releases.auth));
      if (endpoint === 'config')
         return respond(res, 200, portalConfig(portal, lang));
      if (!session()) return unauthorized(res);
      if (endpoint === 'menus')
         return respond(res, 200, portalMenus(portal, lang));
      const page = portal.pages.find(
         item => endpoint === 'pages/' + item.key + '/rendered'
      );
      return page
         ? respond(res, 200, renderPage(page, releases, lang))
         : respond(res, 404, { error: 'not_found' });
   };
}
