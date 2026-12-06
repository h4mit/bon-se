import { expect, test, type Page } from '@playwright/test';

const RUNTIME_PATH = '/widget-runtime/bon3-angular-3.0.0.js';

/** Collects uncaught page errors; console noise from the backend is allowed. */
function trackPageErrors(page: Page): string[] {
   const errors: string[] = [];
   page.on('pageerror', error => errors.push(error.message));
   return errors;
}

test.describe('portal shell (production build)', () => {
   test('opens the default portal in Persian without uncaught errors', async ({
      page
   }) => {
      const errors = trackPageErrors(page);
      await page.goto('/');

      await expect(page).toHaveURL(/\/bon3\/fa\/dashboard$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      // The shell and the published dashboard layout are mounted; the layout's
      // sections come from the portal's data.
      await expect(page.locator('lib-shell')).toBeAttached();
      await expect(page.locator('[data-page="dashboard"]')).toBeAttached();
      expect(errors).toEqual([]);
   });

   test('keeps the compact portal layout on desktop', async ({
      page,
      isMobile
   }) => {
      test.skip(isMobile, 'Checks the desktop viewport.');
      await page.goto('/');
      await expect(page.locator('lib-shell .sidebar')).toBeHidden();
      await expect(page.locator('lib-shell .app-shell')).toHaveCSS(
         'max-width',
         '500px'
      );
      await expect(page.locator('lib-shell .content')).toBeVisible();
   });

   test.describe('page availability', () => {
      // Mocked API responses must reach Playwright instead of the service worker.
      test.use({ serviceWorkers: 'block' });
      test('shows an empty state when no page is published', async ({
         page
      }) => {
         await page.route('**/pages/dashboard/rendered', route =>
            route.fulfill({ json: { success: true, data: null } })
         );
         await page.goto('/');
         await expect(
            page.locator('[data-page="dashboard"] .page-empty')
         ).toBeVisible();
         await expect(
            page.getByRole('heading', {
               name: 'این صفحه بارگذاری نشده یا مشکلی دارد'
            })
         ).toBeVisible();
      });

      test('shows an empty state for a published page without sections', async ({
         page
      }) => {
         await page.route('**/pages/dashboard/rendered', route =>
            route.fulfill({
               json: { success: true, data: { schema: { sections: [] } } }
            })
         );
         await page.goto('/');
         await expect(page.locator('.bon3-page .page-empty')).toBeVisible();
         await expect(
            page.getByRole('heading', {
               name: 'این صفحه بارگذاری نشده یا مشکلی دارد'
            })
         ).toBeVisible();
      });

      test('renders published content without the empty state', async ({
         page
      }) => {
         await page.route('**/pages/dashboard/rendered', route =>
            route.fulfill({
               json: {
                  success: true,
                  data: {
                     schema: {
                        sections: [
                           { type: 'hero', titleKey: 'dashboard.hero.title' }
                        ]
                     }
                  }
               }
            })
         );
         await page.goto('/');
         await expect(page.locator('.page-hero h1')).toBeVisible();
         await expect(page.locator('.page-empty')).toHaveCount(0);
      });

      test('retries the unavailable page and renders recovered content', async ({
         page
      }) => {
         let recovered = false;
         await page.route('**/pages/dashboard/rendered', route =>
            route.fulfill({
               json: {
                  success: true,
                  data: recovered
                     ? {
                          schema: {
                             sections: [
                                {
                                   type: 'hero',
                                   titleKey: 'dashboard.hero.title'
                                }
                             ]
                          }
                       }
                     : null
               }
            })
         );
         await page.goto('/');
         await expect(page.locator('.page-empty')).toBeVisible();
         recovered = true;
         await page.getByRole('button', { name: 'تلاش دوباره' }).click();
         await expect(page.locator('.page-hero h1')).toBeVisible();
         await expect(page.locator('.page-empty')).toHaveCount(0);
      });

      test('localizes the unavailable page in English', async ({ page }) => {
         await page.route('**/pages/dashboard/rendered', route =>
            route.fulfill({ json: { success: true, data: null } })
         );
         await page.goto('/bon3/en/dashboard');
         await expect(
            page.getByRole('heading', { name: 'This page could not be loaded' })
         ).toBeVisible();
         await expect(
            page.getByRole('button', { name: 'Try again' })
         ).toBeVisible();
         await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
      });
   });

   test.describe('Keycloak permissions', () => {
      test.use({ serviceWorkers: 'block' });

      test('shows a no-access state for a forbidden widget slot', async ({
         page
      }) => {
         const errors = trackPageErrors(page);
         await page.route('**/pages/dashboard/rendered', route =>
            route.fulfill({
               json: {
                  success: true,
                  data: {
                     pageName: 'dashboard',
                     schema: {
                        sections: [
                           {
                              type: 'widgets',
                              sectionId: 'main',
                              items: [
                                 {
                                    type: 'slot',
                                    slotId: 'loan',
                                    access: 'forbidden'
                                 }
                              ]
                           }
                        ]
                     }
                  }
               }
            })
         );
         await page.goto('/');
         await expect(page.locator('lib-widget-forbidden')).toContainText(
            'شما به این بخش دسترسی ندارید.'
         );
         await expect(page.locator('lib-layout-slot')).toHaveCount(0);
         expect(errors).toEqual([]);
      });

      test('routes a page without permission to the forbidden page', async ({
         page
      }) => {
         await page.route('**/pages/transfer/rendered', route =>
            route.fulfill({
               status: 403,
               json: { success: false, code: 'page_forbidden' }
            })
         );
         await page.goto('/bon3/fa/transfer');
         await expect(page).toHaveURL(/\/bon3\/fa\/page-forbidden$/);
         await expect(
            page.getByRole('heading', { name: 'به این صفحه دسترسی ندارید' })
         ).toBeVisible();
      });
   });

   test('runs zoneless and applies the Bon3 design system theme', async ({
      page
   }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/bon3\/fa(\/|$)/);

      const state = await page.evaluate(() => ({
         zone: 'Zone' in window,
         surface: getComputedStyle(document.documentElement)
            .getPropertyValue('--b3-surface')
            .trim()
      }));
      expect(state.zone).toBe(false);
      expect(state.surface).not.toBe('');
   });

   test('serves the versioned shared widget runtime', async ({ request }) => {
      const response = await request.get(RUNTIME_PATH);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('javascript');
      expect(response.headers()['cache-control']).toContain('immutable');
   });

   test('renders text with the Persian Yekan font', async ({ page }) => {
      await page.goto('/not-found');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // fonts.check() is also true when no such @font-face exists, so require
      // a declared Yekan face that the rendered text actually loaded.
      const loaded = await page.evaluate(async () => {
         await document.fonts.ready;
         return [...document.fonts].some(
            face =>
               face.family.replace(/["']/g, '') === 'Yekan Bakh FaNum' &&
               face.status === 'loaded'
         );
      });
      expect(loaded).toBe(true);
   });

   test('shows the not-found page for unknown routes', async ({ page }) => {
      const errors = trackPageErrors(page);
      await page.goto('/not-found');
      await expect(page).toHaveURL(/\/not-found$/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('script[src*="/widget-runtime/"]')).toHaveCount(
         0
      );
      expect(errors).toEqual([]);
   });
});
