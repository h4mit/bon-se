import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { access, mkdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBankHandler, openBankDatabase } from '../../mocks/bank.mjs';
import { portals, iconAsset } from './portals.mjs';
import { portalApi } from './portal-api.mjs';
import { serveFile, shellDir, widgetDir } from './files.mjs';

const name = process.env.BANK_DEMO_HOST || 'bank.localhost';
if (name !== '127.0.0.1' && !portals.some(portal => portal.host === name))
   throw new Error('Use a loopback demo hostname.');
const port = Number(process.env.BANK_DEMO_PORT ?? 4327);
if (!Number.isInteger(port) || port < 0 || port > 65535)
   throw new Error('Invalid demo port.');
const cert = process.env.BANK_DEMO_CERT,
   key = process.env.BANK_DEMO_KEY;
if (Boolean(cert) !== Boolean(key))
   throw new Error('Both TLS files are required.');
if (name === '127.0.0.1' && !cert)
   throw new Error('Use bank.localhost for the HTTP demo.');
const database = resolve(
   process.env.BANK_DEMO_DB ||
      fileURLToPath(new URL('../../tmp/bon3-bank/demo.sqlite', import.meta.url))
);
const releases = JSON.parse(
   await readFile(join(widgetDir, 'releases.json'), 'utf8')
);
await access(join(shellDir, 'index.html'));
await mkdir(dirname(database), { recursive: true });
const db = openBankDatabase(database);
const tenants = new Map(
   portals.map(portal => {
      const bank = createBankHandler(db, portal.id);
      const assigned = Object.fromEntries(
         portal.widgetKeys.map(key => [key, releases[key]])
      );
      return [
         portal.host,
         {
            portal,
            bank,
            assets: assigned,
            api: portalApi(db, bank, assigned, portal)
         }
      ];
   })
);
let defaultTenant = tenants.get(name);
if (name === '127.0.0.1') {
   defaultTenant = [...tenants.values()].find(
      t => t.portal.id === (process.env.BANK_DEMO_PORTAL || 'bon3-bank')
   );
   if (!defaultTenant) throw new Error('Unknown demo portal.');
}
async function handle(req, res) {
   res.setHeader('X-Content-Type-Options', 'nosniff');
   res.setHeader('Referrer-Policy', 'same-origin');
   res.setHeader('X-Robots-Tag', 'noindex');
   try {
      const authority = req.headers.host || '';
      const host = authority.split(':')[0];
      const tenant =
         host === name
            ? defaultTenant
            : name === '127.0.0.1'
              ? undefined
              : tenants.get(host);
      if (!tenant || authority !== host + ':' + server.address().port) {
         res.writeHead(421);
         return res.end();
      }
      const { portal, bank, api, assets } = tenant;
      let path = new URL(req.url, 'http://' + authority).pathname;
      if (path.startsWith('/demo-api/auth/')) return await bank(req, res);
      if (['GET', 'HEAD'].includes(req.method)) {
         const icon = portal.pages.find(page => iconAsset(page) === path);
         if (icon) path = '/bank-icons/' + icon.symbol + '.svg';
         if (path === '/api/assets/bon3-bank-symbol.svg')
            path = '/logos/Bon3-Symbol.svg';
      }
      if (path.startsWith('/api/')) {
         return await api(req, res, path);
      }
      if (!['GET', 'HEAD'].includes(req.method)) {
         res.writeHead(405);
         return res.end();
      }
      if (path === '/') {
         res.writeHead(302, {
            Location: '/' + portal.id + '/fa/dashboard',
            'cache-control': 'no-store'
         });
         res.end();
      } else if (!(await serveFile(req, res, path, assets, portal))) {
         res.writeHead(404);
         res.end();
      }
   } catch (error) {
      if (!res.headersSent) res.writeHead(500);
      res.end();
      if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE')
         console.error('Demo request failed:', error.message);
   }
}
const server = cert
   ? httpsServer(
        { cert: await readFile(cert), key: await readFile(key) },
        handle
     )
   : httpServer(handle);
server.on('error', error => {
   console.error(error.message);
   db.close();
   process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () =>
   console.log(
      (cert ? 'https' : 'http') +
         '://' +
         name +
         ':' +
         server.address().port +
         '/' +
         defaultTenant.portal.id +
         '/fa/dashboard'
   )
);
function close() {
   server.close(() => db.close());
}
process.once('SIGINT', close);
process.once('SIGTERM', close);
