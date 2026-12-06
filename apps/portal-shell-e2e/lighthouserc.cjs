// Lighthouse CI on the portal-shell production build, served like nginx by
// tools/e2e/serve-production.mjs with /api proxied to a running local Control
// API (`docker compose up -d mongo redis && pnpm exec nx serve metabase-control --inspect=false --watch=false`).
// LHCI_API_ORIGIN can point to an isolated Control instance used by these audits.
//
// LHCI_FORM_FACTOR=mobile (default) audits /not-found, whose content does not
// depend on portal data; desktop also audits the compact dashboard shell, including its empty state.
const formFactor =
   process.env.LHCI_FORM_FACTOR === 'desktop' ? 'desktop' : 'mobile';
const port = Number(process.env.LHCI_PORT ?? 4321);
const origin = `http://127.0.0.1:${port}`;
// Same isolated Control port as the Playwright suite (E2E_API_PORT).
const apiOrigin = process.env.LHCI_API_ORIGIN ?? 'http://127.0.0.1:4311';
// Mobile runs under simulated slow 4G. The shell is a client-rendered SPA
// that paints after main.js and /config/runtime-config.json, so its measured
// mobile LCP is about 3.6-4.4 s; the gate guards that level. Reaching 2.5 s
// needs server-side rendering or prerendering of the shell.
const gate =
   formFactor === 'desktop'
      ? { performance: 0.9, lcp: 2500 }
      : { performance: 0.8, lcp: 4500 };
const urls =
   formFactor === 'desktop'
      ? [`${origin}/`, `${origin}/not-found`]
      : [`${origin}/not-found`];

module.exports = {
   ci: {
      collect: {
         startServerCommand: `node tools/e2e/serve-production.mjs --root dist/apps/portal-shell/browser --port ${port} --api ${apiOrigin}`,
         startServerReadyPattern: 'Serving',
         startServerReadyTimeout: 30000,
         url: urls,
         numberOfRuns: 3,
         settings: {
            ...(formFactor === 'desktop' ? { preset: 'desktop' } : {}),
            chromeFlags: '--headless=new --no-sandbox',
            onlyCategories: [
               'performance',
               'accessibility',
               'best-practices',
               'seo'
            ]
         }
      },
      assert: {
         assertions: {
            'categories:performance': ['error', { minScore: gate.performance }],
            'categories:accessibility': ['error', { minScore: 0.9 }],
            'categories:best-practices': ['error', { minScore: 0.9 }],
            'categories:seo': ['error', { minScore: 0.9 }],
            'largest-contentful-paint': [
               'error',
               { maxNumericValue: gate.lcp }
            ],
            'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
            'total-blocking-time': ['error', { maxNumericValue: 200 }]
         }
      },
      upload: {
         target: 'filesystem',
         outputDir: `dist/.lighthouseci/portal-shell-${formFactor}`
      }
   }
};
