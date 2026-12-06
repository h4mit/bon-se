import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

// Playwright loads this config as CommonJS (the workspace is not ESM).
const workspaceRoot = resolve(__dirname, '../..');
const port = Number(process.env.E2E_PORT ?? 4320);
const apiPort = Number(process.env.E2E_API_PORT ?? 4311);
const baseURL = `http://127.0.0.1:${port}`;
const localChromium = process.env.CHROME_EXECUTABLE
   ? { launchOptions: { executablePath: process.env.CHROME_EXECUTABLE } }
   : {};

/**
 * Production end-to-end checks: the portal-shell production build served like
 * nginx (tools/e2e/serve-production.mjs) against a local Control API backed by
 * the docker-compose Mongo and Redis.
 */
export default defineConfig({
   testDir: './src',
   outputDir: '../../dist/.playwright/portal-shell-e2e/test-output',
   fullyParallel: true,
   // Bounded so the browsers, Control and Mongo fit on a developer laptop.
   workers: 2,
   forbidOnly: !!process.env.CI,
   retries: 0,
   reporter: [
      ['list'],
      [
         'html',
         {
            open: 'never',
            outputFolder: '../../dist/.playwright/portal-shell-e2e/report'
         }
      ]
   ],
   use: {
      baseURL,
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure'
   },
   projects: [
      {
         name: 'chromium-mobile',
         use: { ...devices['Pixel 7'], ...localChromium }
      },
      {
         name: 'chromium-desktop',
         use: { ...devices['Desktop Chrome'], ...localChromium }
      },
      {
         name: 'firefox',
         use: { ...devices['Desktop Firefox'] }
      },
      {
         name: 'webkit-mobile',
         use: { ...devices['iPhone 14'] }
      }
   ],
   webServer: [
      {
         command:
            `docker compose up -d mongo redis && METABASE_ADMIN_PORT=${apiPort} pnpm exec nx serve metabase-control --inspect=false --watch=false`,
         url: `http://127.0.0.1:${apiPort}/api/healthz`,
         cwd: workspaceRoot,
         reuseExistingServer: true,
         timeout: 240_000
      },
      {
         command: `node tools/e2e/serve-production.mjs --root dist/apps/portal-shell/browser --port ${port} --api http://127.0.0.1:${apiPort}`,
         url: `${baseURL}/healthz`,
         cwd: workspaceRoot,
         reuseExistingServer: !process.env.CI,
         timeout: 30_000
      }
   ]
});
