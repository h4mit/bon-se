// Explicit Playwright fixture for the local Compose replica. All writes stay in
// the E2E database. The regular launcher starts an empty project.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { prepareLocalBackend } from '../dev/local-backend.mjs';

const profile = prepareLocalBackend(process.cwd(), process.env);
if (
   profile.BON3_ENVIRONMENT !== 'development' ||
   profile.NODE_ENV === 'production'
) {
   throw new Error('Portal E2E requires the local development profile.');
}
const port = /^127\.0\.0\.1:(\d+)$/.exec(profile.MONGODB_HOSTS)?.[1];
if (!port) throw new Error('Portal E2E requires the local Compose MongoDB.');
const database = 'bon3_portal_e2e';
const env = {
   ...profile,
   BON3_DEV_MONGO_PORT: port,
   BON3_ADMIN_PORT: process.env.E2E_API_PORT ?? '4311',
   MONGODB_DB: database,
   REDIS_URL: 'redis://127.0.0.1:6379/14'
};
function compose(...args) {
   execFileSync('docker', ['compose', ...args], { env, stdio: 'inherit' });
}
compose('up', '-d', 'mongo', 'redis');
compose('run', '--rm', '--no-deps', '-T', 'mongo-init');
compose(
   'up',
   '--wait',
   '--wait-timeout',
   '180',
   '--no-recreate',
   'mongo',
   'redis'
);

const schema = { sections: [] };
const page = {
   pageName: 'dashboard',
   path: 'dashboard',
   labelFa: 'داشبورد',
   labelEn: 'Dashboard',
   category: 'pages',
   icon: 'PAGE',
   order: 1,
   kycVisibility: 'all',
   status: 'published',
   publishedSchema: schema,
   draftSchema: schema,
   version: 1
};
const portal = {
   portalName: 'bon3',
   displayName: 'Bon3 E2E',
   portalType: 'retail',
   status: 'active',
   supportedLanguages: ['fa', 'en'],
   channels: ['web', 'pwa'],
   domains: ['127.0.0.1'],
   authWidgetId: '',
   kycEnabled: false,
   branding: {},
   pages: [page],
   routes: []
};
compose(
   'exec',
   '-T',
   'mongo',
   'mongosh',
   database,
   '--quiet',
   '--eval',
   `db.portalentities.updateOne({ portalName: "bon3" }, { $set: ${JSON.stringify(portal)} }, { upsert: true })`
);
const require = createRequire(import.meta.url);
execFileSync(
   process.execPath,
   [require.resolve('nx/bin/nx.js'), 'run', 'bon3-control:serve:e2e'],
   { env, stdio: 'inherit' }
);
