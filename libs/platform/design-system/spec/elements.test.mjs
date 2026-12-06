import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { chromium } from '@playwright/test';

test('banking controls use native interactions, document direction and the active palette', async t => {
   const output = new URL('../../../../dist/design-system/', import.meta.url);
   const assets = new Map(
      await Promise.all(
         ['bon3-design-system.js', 'theme.css'].map(async name => [
            '/' + name,
            await readFile(new URL(name, output))
         ])
      )
   );
   const server = createServer((req, res) => {
      const asset = assets.get(req.url);
      if (asset) {
         res.writeHead(200, {
            'Content-Type': req.url.endsWith('.css')
               ? 'text/css'
               : 'text/javascript'
         }).end(asset);
      } else if (req.url === '/') {
         res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
            .end(`<!doctype html>
         <html dir="rtl" lang="fa"><head><link rel="stylesheet" href="/theme.css"><script type="module" src="/bon3-design-system.js"></script></head>
         <body><bon3-app-header heading="بانک"><span slot="start">Bon3</span></bon3-app-header>
         <bon3-card heading="حساب"><bon3-field><label for="account" slot="label">شماره حساب</label><input id="account"></bon3-field></bon3-card>
         <bon3-button>پرداخت</bon3-button><bon3-alert closable close-label="بستن">ذخیره شد</bon3-alert>
         <nav aria-label="پورتال"><bon3-bottom-navigation><bon3-bottom-navigation-item label="خانه" selected>
         <bon3-icon slot="icon" name="home"></bon3-icon></bon3-bottom-navigation-item></bon3-bottom-navigation></nav>
         <a href="#accounts"><bon3-menu-item label="حساب‌ها"></bon3-menu-item></a></body></html>`);
      } else res.writeHead(404).end();
   });
   server.listen(0, '127.0.0.1');
   await once(server, 'listening');
   t.after(() => server.close());
   const browser = await chromium.launch({
      channel: process.env.PLAYWRIGHT_CHANNEL || undefined
   });
   t.after(() => browser.close());
   const page = await browser.newPage();
   await page.goto('http://127.0.0.1:' + server.address().port);
   await page.evaluate(() =>
      Promise.all(
         [
            'bon3-field',
            'bon3-button',
            'bon3-alert',
            'bon3-bottom-navigation-item'
         ].map(name => customElements.whenDefined(name))
      )
   );
   assert.equal(await page.getByRole('heading', { name: 'بانک' }).count(), 1);
   await page.getByLabel('شماره حساب').fill('1201');
   assert.equal(await page.locator('#account').inputValue(), '1201');
   await page.evaluate(() => {
      window.actions = [];
      for (const event of ['bon3-press', 'bon3-close', 'bon3-select']) {
         document.addEventListener(event, e =>
            window.actions.push([e.type, e.composed])
         );
      }
   });
   const button = page.getByRole('button', { name: 'پرداخت' });
   await button.focus();
   await page.keyboard.press('Space');
   await page.getByRole('button', { name: 'بستن' }).click();
   const home = page.getByRole('button', { name: 'خانه' });
   assert.equal(await home.getAttribute('aria-current'), 'page');
   await home.focus();
   await page.keyboard.press('Enter');
   assert.deepEqual(await page.evaluate(() => window.actions), [
      ['bon3-press', true],
      ['bon3-close', true],
      ['bon3-select', true]
   ]);
   await page.locator('bon3-button').evaluate(el => (el.disabled = true));
   assert.equal(await button.isDisabled(), true);
   await page.getByRole('link', { name: 'حساب‌ها' }).click();
   assert.equal(new URL(page.url()).hash, '#accounts');
   const card = page.locator('bon3-card [part="surface"]');
   const surface = () =>
      card.evaluate(el => getComputedStyle(el).backgroundColor);
   const light = await surface();
   await page.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
      document.documentElement.dir = 'ltr';
   });
   assert.notEqual(await surface(), light);
   assert.equal(
      await home.evaluate(el => getComputedStyle(el).direction),
      'ltr'
   );
});
