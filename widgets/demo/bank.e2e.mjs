import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { expect } from '@playwright/test';
import { expectPhoneLayout, startTestBank, watchBrowser } from './e2e-host.mjs';

const portal = '/bon3-bank/fa/';
const authTag = 'b3w-bank-demo-auth';
const widget = (page, name) => page.locator('b3w-bon3-bank-' + name);

async function screenshot(page, name) {
   const directory = process.env.BANK_DEMO_SCREENSHOTS;
   if (directory) {
      await mkdir(directory, { recursive: true });
      await page.screenshot({ path: join(directory, name + '.png') });
   }
}

async function register(page, phone, password) {
   const auth = page.locator(authTag);
   await auth.locator('button[data-mode=register]').click();
   await expect(page).toHaveURL(/\/fa\/register$/);
   await auth.locator('input[name=name]').fill('مشتری آزمایشی');
   await auth.locator('input[name=phone]').fill(phone);
   await auth.locator('input[name=password]').fill(password);
   await auth.locator('input[name=confirm]').fill(password);
   await auth.locator('button[type=submit]').click();
   await expect(page).toHaveURL(/\/fa\/dashboard$/);
}

async function revealWidgets(page) {
   await page.locator('[data-page=dashboard] .widget-board').first().waitFor();
   const placeholders = page.locator('.lazy-placeholder');
   for (let index = 0; index < 8; index++) {
      const remaining = await placeholders.evaluateAll(nodes => {
         nodes[0]?.scrollIntoView({ block: 'center' });
         return nodes.length;
      });
      if (!remaining) break;
      await expect.poll(() => placeholders.count()).toBeLessThan(remaining);
   }
}

test(
   'Bon3 Bank loads four real widgets and keeps each demo session and card independent',
   { timeout: 100_000 },
   async t => {
      const origin = await startTestBank(t);
      const browser = await chromium.launch();
      t.after(() => browser.close());
      const password = randomBytes(18).toString('base64url');
      const alice = await browser.newContext({
         viewport: { width: 1366, height: 900 },
         serviceWorkers: 'block'
      });
      const page = await alice.newPage();
      const errors = [];
      watchBrowser(page, errors);
      await page.goto(origin);
      await page.locator(authTag).waitFor();
      await expectPhoneLayout(page, 390);
      await screenshot(page, 'login-web');
      await register(page, '۰۹۰۰۰۰۰۰۰۰۱', password);
      await revealWidgets(page);
      await expectPhoneLayout(page, 390, true);
      const accounts = widget(page, 'accounts');
      await accounts.getByRole('button', { name: 'پنهان کردن موجودی' }).click();
      await expect(accounts.getByText('موجودی پنهان است')).toBeAttached();
      await accounts.getByRole('button', { name: 'نمایش موجودی' }).click();
      await expect(
         accounts.getByRole('button', { name: 'همه حساب‌ها' })
      ).toHaveAttribute('aria-pressed', 'true');

      const activity = widget(page, 'activity');
      const search = activity.getByRole('searchbox');
      await search.fill('مترو');
      await expect(activity.getByRole('listitem')).toHaveCount(1);
      await expect(activity.getByText('شارژ کارت مترو')).toBeVisible();
      await search.fill('');
      await expect(widget(page, 'spending').getByRole('heading')).toBeVisible();
      const cards = widget(page, 'cards');
      await cards.getByRole('button', { name: 'مسدودسازی موقت' }).click();
      await expect(
         cards.getByRole('button', { name: 'فعال‌سازی کارت' })
      ).toBeVisible();
      await page.reload();
      await revealWidgets(page);
      await expect(
         cards.getByRole('button', { name: 'فعال‌سازی کارت' })
      ).toBeVisible();
      await accounts.scrollIntoViewIfNeeded();
      await screenshot(page, 'dashboard-web');

      const bob = await browser.newContext({
         viewport: { width: 412, height: 844 },
         isMobile: true,
         hasTouch: true,
         serviceWorkers: 'block'
      });
      const mobile = await bob.newPage();
      watchBrowser(mobile, errors);
      await mobile.goto(origin);
      await mobile.locator(authTag).waitFor();
      await expectPhoneLayout(mobile, 412);
      await screenshot(mobile, 'login-mobile');
      await register(
         mobile,
         '09000000002',
         randomBytes(18).toString('base64url')
      );
      await revealWidgets(mobile);
      await expectPhoneLayout(mobile, 412, true);
      await expect(
         widget(mobile, 'cards').getByRole('button', { name: 'مسدودسازی موقت' })
      ).toBeVisible();
      await widget(mobile, 'accounts').scrollIntoViewIfNeeded();
      assert.ok(
         await mobile.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth
         )
      );
      await screenshot(mobile, 'dashboard-mobile');

      await page.goto(origin + portal + 'profile');
      await page.getByRole('button', { name: 'خروج از حساب' }).click();
      await page.locator(authTag).waitFor();
      const session = await page.evaluate(async () =>
         (await fetch('/demo-api/auth/me')).json()
      );
      assert.deepEqual(session, { user: null, csrfToken: null });
      await page.goto(origin + '/bon3-bank/en/login');
      const auth = page.locator(authTag);
      await expect(
         auth.getByRole('heading', { name: 'Sign in to your account' })
      ).toBeVisible();
      await auth.locator('input[name=phone]').fill('09000000001');
      await auth.locator('input[name=password]').fill(password);
      await auth.locator('button[type=submit]').click();
      await expect(page).toHaveURL(/\/en\/dashboard$/);
      await revealWidgets(page);
      await expect(
         cards.getByRole('button', { name: 'Unfreeze card' })
      ).toBeVisible();
      assert.deepEqual(errors, []);
   }
);
