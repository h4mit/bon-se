import { expect, test, type Page } from '@playwright/test';
import manifest from '../widget.manifest.json' with { type: 'json' };

// The element tag comes from the manifest, so this suite survives `pnpm run init`.
const WIDGET = manifest.elementTag;
const PREVIEW_NAV = '#b3w-preview-shell-nav';

/** Fails the test on uncaught errors and console errors. */
function trackErrors(page: Page): string[] {
   const errors: string[] = [];
   page.on('pageerror', error => errors.push(error.message));
   page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
   });
   return errors;
}

test.describe('widget preview', () => {
   test('renders the home page in RTL with Teyf components', async ({
      page
   }) => {
      const errors = trackErrors(page);
      await page.goto('/');

      const widget = page.locator(WIDGET);
      await expect(widget.locator('h2')).not.toBeEmpty();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      expect(
         await page.evaluate(() => !!customElements.get('teyf-button'))
      ).toBe(true);
      await expect(
         widget.locator('teyf-button', { hasText: 'مشاهده جزئیات' })
      ).toBeVisible();
      expect(errors).toEqual([]);
   });

   test('renders with the Persian Yekan font', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator(WIDGET).locator('h2')).toBeVisible();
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

   test('navigates between pages through the widget router', async ({
      page
   }) => {
      const errors = trackErrors(page);
      await page.goto('/');
      const widget = page.locator(WIDGET);

      await widget.locator('teyf-button', { hasText: 'مشاهده جزئیات' }).click();
      await expect(widget.locator('h2')).toHaveText('جزئیات');
      await expect(page).toHaveURL(/\/detail$/);

      await widget
         .locator('teyf-button', { hasText: 'بازگشت به خانه' })
         .click();
      await expect(widget.locator('h2')).not.toBeEmpty();
      await expect(page).toHaveURL(/\/$/);

      await page.goBack();
      await expect(widget.locator('h2')).toHaveText('جزئیات');
      expect(errors).toEqual([]);
   });

   test('opens a deep link directly', async ({ page }) => {
      await page.goto('/detail');
      await expect(page.locator(WIDGET).locator('h2')).toHaveText('جزئیات');
   });

   test('keeps content clear of the portal navigation without horizontal scroll', async ({
      page
   }) => {
      await page.goto('/');
      const actions = page.locator(WIDGET).locator('nav.actions');
      await expect(actions).toBeVisible();
      await actions.scrollIntoViewIfNeeded();

      const actionsBox = await actions.boundingBox();
      const navBox = await page.locator(PREVIEW_NAV).boundingBox();
      expect(actionsBox).not.toBeNull();
      expect(navBox).not.toBeNull();
      if (actionsBox && navBox) {
         expect(actionsBox.y + actionsBox.height).toBeLessThanOrEqual(navBox.y);
      }

      const overflow = await page.evaluate(() => {
         const root = document.scrollingElement ?? document.documentElement;
         return root.scrollWidth - root.clientWidth;
      });
      expect(overflow).toBeLessThanOrEqual(0);
   });
});
