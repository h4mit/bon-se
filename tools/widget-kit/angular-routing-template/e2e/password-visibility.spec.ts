import { expect, test } from '@playwright/test';
import manifest from '../widget.manifest.json' with { type: 'json' };

test.describe('authentication password visibility', () => {
   test.skip(
      manifest.kind !== 'authentication',
      'Authentication starter routes'
   );

   test('reveals only the chosen password without submitting the form', async ({
      page
   }) => {
      const mutations: string[] = [];
      await page.route('**/api/auth/portal/**', async route => {
         mutations.push(route.request().method());
         await route.fulfill({ json: { success: true, data: {} } });
      });
      await page.goto('/register');
      const widget = page.locator(manifest.elementTag);
      const password = widget.locator('input[name=password]');
      const confirmation = widget.locator('input[name=passwordConfirmation]');
      const toggles = widget.getByRole('button', { name: 'نمایش رمز عبور' });
      await expect(toggles).toHaveCount(2);
      const [first, second] = await toggles.all();
      await password.fill('Example!123');
      await confirmation.fill('Example!123');
      await expect(password).toHaveAccessibleDescription(
         await widget.locator('small').innerText()
      );
      await first.focus();
      await first.press('Space');
      await expect(first).toBeFocused();
      await expect(first).toHaveAttribute('aria-pressed', 'true');
      await expect(first).toHaveAttribute('title', 'پنهان کردن رمز عبور');
      await expect(password).toHaveAttribute('type', 'text');
      await expect(password).toHaveAttribute('spellcheck', 'false');
      await expect(password).toHaveAttribute('autocapitalize', 'off');
      await expect(password).toHaveAttribute('autocorrect', 'off');
      await expect(confirmation).toHaveAttribute('type', 'password');
      await second.click();
      await expect(confirmation).toHaveAttribute('type', 'text');
      await first.press('Enter');
      await expect(password).toHaveAttribute('type', 'password');
      await expect(first).toHaveAttribute('aria-pressed', 'false');
      await expect(second).toHaveAttribute('aria-pressed', 'true');
      await expect(password).toHaveValue('Example!123');
      await expect(confirmation).toHaveValue('Example!123');
      await expect(password).toHaveAttribute('autocomplete', 'new-password');
      expect(mutations).toEqual([]);
   });
});
