import { expect, test } from '@playwright/test';
import manifest from '../widget.manifest.json' with { type: 'json' };

test.describe('independent authentication widget', () => {
   test.skip(
      manifest.kind !== 'authentication',
      'Authentication starter routes'
   );

   test('opens the dashboard only after OTP and a separate verified profile', async ({
      page
   }) => {
      const calls: string[] = [];
      let authorized = false;
      await page.route('**/api/auth/portal/**', async route => {
         const req = route.request();
         const path = new URL(req.url()).pathname;
         calls.push(path);
         expect(req.headers()['x-bon3-portal']).toBeTruthy();
         expect(req.headers().authorization).toBeUndefined();
         if (path.endsWith('/start')) {
            expect(req.postDataJSON()).toEqual({
               username: 'preview.user',
               password: 'Preview!123'
            });
            await route.fulfill({
               json: { success: true, data: { otpLength: 5 } }
            });
         } else if (path.endsWith('/verify-otp')) {
            expect(req.postDataJSON()).toEqual({ otp: '12345' });
            authorized = true;
            await route.fulfill({
               headers: {
                  'Set-Cookie':
                     'b3_csrf=preview-fixture; SameSite=Strict; Path=/'
               },
               json: { success: true, data: { ok: true } }
            });
         } else if (path.endsWith('/me') && authorized) {
            await route.fulfill({
               json: {
                  success: true,
                  data: {
                     portalName: req.headers()['x-bon3-portal'],
                     phone: '09120000000'
                  }
               }
            });
         } else {
            await route.fulfill({ status: 401, json: { success: false } });
         }
      });
      await page.goto('/login');
      const widget = page.locator(manifest.elementTag);
      await widget.locator('input[name="username"]').fill('preview.user');
      await widget.locator('input[name="password"]').fill('Preview!123');
      await widget.locator('button[type="submit"]').click();
      const otp = widget.locator('input[autocomplete="one-time-code"]');
      await otp.fill('1234');
      await widget.locator('button[type="submit"]').click();
      expect(calls).toEqual(['/api/auth/portal/start']);
      await otp.fill('12345');
      await widget.locator('button[type="submit"]').click();
      await expect(
         widget.getByRole('heading', { name: 'وارد حساب شدید' })
      ).toBeVisible();
      expect(calls).toEqual([
         '/api/auth/portal/start',
         '/api/auth/portal/verify-otp',
         '/api/auth/portal/me'
      ]);
   });

   test('opens registration and password recovery from the login form', async ({
      page
   }) => {
      const calls: string[] = [];
      await page.route('**/api/auth/portal/**', async route => {
         calls.push(new URL(route.request().url()).pathname);
         await route.fulfill({ json: { success: true, data: { ok: true } } });
      });
      await page.goto('/login');
      const widget = page.locator(manifest.elementTag);
      await widget.getByRole('link', { name: 'ثبت‌نام' }).click();
      const field = (name: string) => widget.locator(`input[name="${name}"]`);
      const submit = () => widget.locator('button[type="submit"]').click();
      await field('username').fill('preview.user');
      await field('password').fill('Preview!123');
      await field('passwordConfirmation').fill('Preview!123');
      await field('phone').fill('09120000000');
      await field('nationalCode').fill('1234567891');
      await submit();
      await field('otp').fill('12345');
      await submit();
      await expect(field('username')).toBeVisible();
      await widget.getByRole('link', { name: 'بازیابی رمز عبور' }).click();
      await field('nationalCode').fill('1234567891');
      await field('phone').fill('09120000000');
      await submit();
      await field('otp').fill('23456');
      await submit();
      await field('password').fill('Changed!123');
      await field('passwordConfirmation').fill('Changed!123');
      await submit();
      await expect(field('username')).toBeVisible();
      expect(calls).toEqual([
         '/api/auth/portal/register',
         '/api/auth/portal/register/verify',
         '/api/auth/portal/password-reset/start',
         '/api/auth/portal/password-reset/verify',
         '/api/auth/portal/password-reset/complete'
      ]);
   });

   test('requires another login after a forced first-password change', async ({
      page
   }) => {
      const calls: string[] = [];
      await page.route('**/api/auth/portal/**', async route => {
         const path = new URL(route.request().url()).pathname;
         calls.push(path);
         await route.fulfill({
            json: {
               success: true,
               data: {
                  ok: true,
                  passwordChangeRequired: path.endsWith('/verify-otp')
               }
            }
         });
      });
      await page.goto('/otp');
      const widget = page.locator(manifest.elementTag);
      await widget.locator('input[name="otp"]').fill('12345');
      await widget.locator('button[type="submit"]').click();
      await widget.locator('input[name="password"]').fill('Changed!123');
      await widget
         .locator('input[name="passwordConfirmation"]')
         .fill('Changed!123');
      await widget.locator('button[type="submit"]').click();
      await expect(widget.locator('input[name="username"]')).toBeVisible();
      expect(calls).toEqual([
         '/api/auth/portal/verify-otp',
         '/api/auth/portal/first-password'
      ]);
   });
});
