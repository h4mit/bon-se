import assert from 'node:assert/strict';
import test from 'node:test';
import { expect } from '@playwright/test';
import { chromium } from 'playwright';
import { startPreview } from './server.mjs';

async function preview(t, key) {
   const { server, url } = await startPreview(key, 0);
   const stop = async () => {
      if (server.listening) await new Promise(resolve => server.close(resolve));
   };
   t.after(stop);
   return { url, stop };
}

function trackBundles(page) {
   const paths = new Set();
   page.on('request', request => {
      const { pathname } = new URL(request.url());
      if (
         pathname.startsWith('/bank-widgets/') ||
         pathname.startsWith('/widget-runtime/')
      )
         paths.add(pathname);
   });
   return paths;
}

test(
   'a React preview recovers from a missing bundle and a Vue preview stays interactive after its peer stops',
   { timeout: 90000 },
   async t => {
      const activity = await preview(t, 'activity');
      const cards = await preview(t, 'cards');
      const browser = await chromium.launch();
      t.after(() => browser.close());
      const reactPage = await browser.newPage();
      const vuePage = await browser.newPage();
      const reactBundles = trackBundles(reactPage);
      const vueBundles = trackBundles(vuePage);

      await reactPage.route('**/bank-widgets/activity.js', route =>
         route.abort()
      );
      await Promise.all([
         reactPage.goto(activity.url),
         vuePage.goto(cards.url)
      ]);
      await expect(reactPage.getByRole('status')).toHaveText(
         'بارگذاری این ویجت انجام نشد.'
      );
      const card = vuePage.locator('b3w-bon3-bank-cards');
      await card.getByRole('button', { name: 'مسدودسازی موقت' }).click();
      await expect(
         card.getByRole('button', { name: 'فعال‌سازی کارت' })
      ).toBeVisible();
      const foreignBundle = await vuePage.evaluate(
         async () => (await fetch('/bank-widgets/activity.js')).status
      );
      assert.equal(foreignBundle, 404);
      await reactPage.unroute('**/bank-widgets/activity.js');
      await reactPage.getByRole('button', { name: 'بارگذاری دوباره' }).click();
      const search = reactPage.getByRole('searchbox');
      await search.fill('مترو');
      await expect(reactPage.getByRole('listitem')).toHaveCount(1);
      await reactPage.close();
      await activity.stop();

      vueBundles.clear();
      await vuePage.reload();
      await card.getByRole('button', { name: 'فعال‌سازی کارت' }).click();
      await expect(
         card.getByRole('button', { name: 'مسدودسازی موقت' })
      ).toBeVisible();
      assert.deepEqual([...reactBundles], ['/bank-widgets/activity.js']);
      assert.deepEqual([...vueBundles], ['/bank-widgets/cards.js']);
   }
);
