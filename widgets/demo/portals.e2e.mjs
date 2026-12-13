import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { expect } from '@playwright/test';
import { persona } from '../../mocks/test/fixture.mjs';
import { openBankDatabase } from '../../mocks/database.mjs';
import { enrollClubMember } from '../../mocks/club.mjs';
import {
   expectDismissibleSuccessToast,
   expectPhoneLayout,
   revealWidgets,
   startBankFixture
} from './e2e-host.mjs';

const widget = (page, key) => page.locator('b3w-bon3-bank-' + key);
const authWidget = page => page.locator('b3w-bank-demo-auth');
const portalUrl = (origin, key) =>
   origin.replace('bank.localhost', key + '.localhost') +
   '/bon3-' +
   key +
   '/fa/';

async function submit(page, credentials, signup = false) {
   const auth = authWidget(page);
   if (signup) {
      await auth.locator('input[name=name]').fill(credentials.name);
      await auth.locator('input[name=confirm]').fill(credentials.password);
   }
   await auth.locator('input[name=phone]').fill(credentials.phone);
   await auth.locator('input[name=password]').fill(credentials.password);
   await auth.locator('button[type=submit]').click();
}

async function sharedReleases(page, tenant) {
   const releases = await page.evaluate(async id => {
      const result = [];
      for (const route of ['activity', 'profile']) {
         const response = await fetch(
            '/api/fa/' + id + '/pages/' + route + '/rendered'
         );
         if (!response.ok) throw new Error('Cannot load ' + route);
         const data = await response.json();
         const { widgetId, widgetIntegrity, widgetBuildUrl } =
            data.schema.sections[0].items[0];
         result.push({ widgetId, widgetIntegrity, widgetBuildUrl });
      }
      return result;
   }, tenant);
   for (const [index, key] of ['activity', 'profile'].entries()) {
      assert.match(
         releases[index].widgetId,
         new RegExp('^bon3-bank-' + key + '-')
      );
      assert.match(
         releases[index].widgetIntegrity,
         /^sha256-[A-Za-z0-9+/]{43}=$/
      );
   }
   return releases;
}

test(
   'Neo savings and Onyx membership run separate apps with shared widget releases',
   { timeout: 90000 },
   async t => {
      const { origin, database } = await startBankFixture(t);
      const browser = await chromium.launch();
      t.after(() => browser.close());
      const ctx = await browser.newContext({
         viewport: { width: 1366, height: 900 },
         locale: 'fa-IR',
         serviceWorkers: 'block'
      });
      const neo = await ctx.newPage();
      const vip = await ctx.newPage();
      const errors = [];
      for (const page of [neo, vip])
         page.on('pageerror', exception => errors.push(exception.message));
      const customer = persona(729);
      const neoBase = portalUrl(origin, 'neo'),
         vipBase = portalUrl(origin, 'onyx');
      await neo.goto(neoBase + 'register');
      await submit(neo, customer, true);
      await expect(neo).toHaveURL(neoBase + 'dashboard');
      await revealWidgets(neo);
      await expectPhoneLayout(neo, 390, true);
      await expect(widget(neo, 'pulse').getByRole('heading')).toBeVisible();
      await expect(widget(neo, 'membership')).toHaveCount(0);
      const pocket = widget(neo, 'pockets');
      await pocket.getByRole('textbox').fill('۱۵۰۰۰۰');
      await pocket.getByRole('button', { name: 'افزودن به پاکت' }).click();
      await expect(pocket.getByRole('status')).toHaveText(
         'مبلغ به پاکت اضافه شد.'
      );
      await neo.reload();
      await revealWidgets(neo);
      await expect(pocket.locator('progress')).toHaveAttribute(
         'value',
         '12650000'
      );
      const neoReleases = await sharedReleases(neo, 'bon3-neo');

      await vip.goto(vipBase + 'dashboard');
      await expect(vip).toHaveURL(vipBase + 'login');
      await expect(
         authWidget(vip).getByRole('heading', { name: 'ورود اعضای باشگاه' })
      ).toBeVisible();
      await expect(authWidget(vip).locator('[data-mode=register]')).toHaveCount(
         0
      );
      await submit(vip, customer);
      await expect(authWidget(vip).getByRole('alert')).toHaveText(
         'ورود فقط برای اعضای باشگاه اونیکس فعال است.'
      );
      const db = openBankDatabase(database);
      try {
         assert.equal(enrollClubMember(db, customer.phone).enrolled, true);
      } finally {
         db.close();
      }
      await submit(vip, customer);
      await expect(vip).toHaveURL(vipBase + 'dashboard');
      await revealWidgets(vip);
      await expectPhoneLayout(vip, 390, true);
      await expect(widget(vip, 'pockets')).toHaveCount(0);
      await expect(widget(vip, 'pulse')).toHaveCount(0);
      assert.deepEqual(await sharedReleases(vip, 'bon3-onyx'), neoReleases);
      const points = widget(vip, 'membership').locator('.points strong');
      await expect(points).toHaveText('۴٬۸۰۰');
      const benefits = widget(vip, 'privileges');
      await benefits
         .getByRole('button', { name: 'انتخاب سالن اختصاصی فرودگاه' })
         .click();
      await benefits.getByRole('button', { name: 'تأیید دریافت' }).click();
      await expectDismissibleSuccessToast(vip);
      await expect(points).toHaveText('۳٬۴۰۰');
      await vip.reload();
      await revealWidgets(vip);
      await expect(points).toHaveText('۳٬۴۰۰');
      await expect(
         benefits.getByRole('button', { name: 'انتخاب سالن اختصاصی فرودگاه' })
      ).toHaveCount(0);
      assert.deepEqual(errors, []);
   }
);
