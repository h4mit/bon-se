import { defineConfig } from '@playwright/test';

// Isolated browser coverage for the installed Teyf element; no API or Docker.
export default defineConfig({
   testDir: './teyf',
   outputDir: '../../dist/.playwright/teyf-navigation/test-output',
   workers: 1,
   reporter: 'list',
   use: {
      browserName: 'chromium',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      launchOptions: process.env.CHROME_EXECUTABLE
         ? { executablePath: process.env.CHROME_EXECUTABLE }
         : undefined,
      trace: 'retain-on-failure'
   }
});
