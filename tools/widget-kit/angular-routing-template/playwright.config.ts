import { existsSync } from 'node:fs';
import { chromium, defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4310);
const baseURL = `http://127.0.0.1:${String(port)}`;

// Snap-packaged editors inject GTK/GIO paths built against an older glibc;
// WebKit must use the libraries Playwright installed instead.
const SNAP_ENVIRONMENT =
   /^(SNAP|SNAP_.+|GIO_MODULE_DIR|GIO_EXTRA_MODULES|GTK_.+)$/;
const webkitEnvironment = Object.fromEntries(
   Object.entries(process.env).filter(
      (entry): entry is [string, string] =>
         entry[1] !== undefined && !SNAP_ENVIRONMENT.test(entry[0])
   )
);

// The Chrome-for-Testing download is blocked in some networks: use an
// installed Chrome when Playwright's own Chromium is missing.
const chromiumExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const chromiumChannel =
   process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ??
   (existsSync(chromium.executablePath()) ? undefined : 'chrome');
const chromiumLaunch = chromiumExecutable
   ? { executablePath: chromiumExecutable }
   : chromiumChannel
     ? { channel: chromiumChannel }
     : {};

/**
 * End-to-end checks against the standalone dev preview (`pnpm run dev`), which
 * renders the widget inside a stand-in portal shell. The production artifact
 * needs the MetaBase host runtime and is covered by the host's e2e suite.
 * Set E2E_WORKERS to limit parallel browsers on a small machine.
 */
export default defineConfig({
   testDir: './e2e',
   fullyParallel: true,
   forbidOnly: !!process.env.CI,
   retries: 0,
   workers: process.env.E2E_WORKERS
      ? Number(process.env.E2E_WORKERS)
      : process.env.CI
        ? 1
        : '50%',
   reporter: process.env.CI
      ? [['list'], ['html', { open: 'never' }]]
      : [['list']],
   use: {
      baseURL,
      locale: 'fa-IR',
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure'
   },
   projects: [
      // The AGENTS.md definition of done: 375x667 and 412x915.
      {
         name: 'chromium-375',
         use: {
            ...devices['Desktop Chrome'],
            viewport: { width: 375, height: 667 },
            launchOptions: chromiumLaunch
         }
      },
      {
         name: 'chromium-412',
         use: {
            ...devices['Desktop Chrome'],
            viewport: { width: 412, height: 915 },
            launchOptions: chromiumLaunch
         }
      },
      {
         name: 'firefox-375',
         use: {
            ...devices['Desktop Firefox'],
            viewport: { width: 375, height: 667 }
         }
      },
      {
         name: 'webkit-375',
         use: {
            ...devices['Desktop Safari'],
            viewport: { width: 375, height: 667 },
            launchOptions: { env: webkitEnvironment }
         }
      }
   ],
   webServer: {
      command: `pnpm exec vite --host 127.0.0.1 --port ${String(port)} --strictPort`,
      url: baseURL,
      // Never test against another widget's preview left on the same port.
      reuseExistingServer: false,
      timeout: 120_000
   }
});
