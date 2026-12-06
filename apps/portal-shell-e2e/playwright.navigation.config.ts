import { defineConfig } from '@playwright/test';

// Isolated browser coverage for the Bon3 navigation elements; no API or Docker.
export default defineConfig({
   testDir: './navigation',
   outputDir: '../../dist/.playwright/design-system-navigation/test-output',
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
