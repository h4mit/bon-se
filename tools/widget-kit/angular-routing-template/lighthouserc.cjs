// Lighthouse CI for the standalone dev preview. Vite serves unbundled dev
// modules here, so performance is reported but not asserted; production
// performance is measured on the MetaBase portal build that hosts widgets.
// SEO is not audited: in production the widget renders inside the portal's
// document and owns no page metadata.
const { existsSync, readFileSync } = require('node:fs');

const port = Number(process.env.LHCI_PORT ?? 4311);
const origin = `http://127.0.0.1:${port}`;
// The widget lists the preview routes to audit in e2e/lighthouse-routes.json,
// e.g. ["/", "/history"]; this file stays the kit's.
const routesFile = 'e2e/lighthouse-routes.json';
const routes = existsSync(routesFile)
   ? JSON.parse(readFileSync(routesFile, 'utf8'))
   : ['/'];
if (
   !Array.isArray(routes) ||
   routes.length === 0 ||
   !routes.every(route => typeof route === 'string' && route.startsWith('/'))
) {
   throw new Error(`${routesFile} must be a non-empty array of "/..." routes`);
}

module.exports = {
   ci: {
      collect: {
         startServerCommand: `pnpm exec vite --host 127.0.0.1 --port ${port} --strictPort`,
         startServerReadyPattern: 'Local',
         startServerReadyTimeout: 120000,
         url: routes.map(route => `${origin}${route}`),
         numberOfRuns: 3,
         settings: {
            chromeFlags: '--headless=new --no-sandbox',
            onlyCategories: ['performance', 'accessibility', 'best-practices']
         }
      },
      assert: {
         assertions: {
            'categories:accessibility': ['error', { minScore: 0.95 }],
            'categories:best-practices': ['error', { minScore: 0.95 }],
            'categories:performance': 'off'
         }
      },
      upload: { target: 'filesystem', outputDir: '.lighthouseci' }
   }
};
