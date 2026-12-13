import { expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export async function startTestBank(t) {
   return (await startBankFixture(t)).origin;
}

export async function startBankFixture(t) {
   const directory = await mkdtemp(join(tmpdir(), 'bon3-bank-e2e-'));
   const database = join(directory, 'bank.sqlite');
   const script = fileURLToPath(new URL('./server.mjs', import.meta.url));
   const child = spawn(process.execPath, [script], {
      env: {
         ...process.env,
         BANK_DEMO_HOST: 'bank.localhost',
         BANK_DEMO_CERT: '',
         BANK_DEMO_KEY: '',
         BANK_DEMO_PORT: '0',
         BANK_DEMO_DB: database
      },
      stdio: ['ignore', 'pipe', 'pipe']
   });
   const stopped = once(child, 'close');
   t.after(async () => {
      if (child.exitCode === null && child.signalCode === null) child.kill();
      await stopped;
      await rm(directory, { recursive: true, force: true });
   });
   let diagnostics = '';
   child.stderr.setEncoding('utf8').on('data', data => {
      diagnostics += data;
   });
   const lines = createInterface({ input: child.stdout });
   const timeout = setTimeout(() => child.kill(), 30_000);
   try {
      for await (const line of lines) {
         const origin = line.match(/http:\/\/bank\.localhost:\d+/);
         if (origin) return { origin: origin[0], database };
      }
      throw new Error(
         'Demo server stopped before reporting its port. ' + diagnostics
      );
   } finally {
      clearTimeout(timeout);
      lines.close();
   }
}

export function watchBrowser(page, errors) {
   let signedOut = false;
   page.on('pageerror', error => errors.push(error.message));
   page.on('response', response => {
      const status = response.status();
      const path = new URL(response.url()).pathname;
      if (path === '/api/bon3-bank-demo/1/sign-out' && status === 204)
         signedOut = true;
      if (
         path.startsWith('/demo-api/auth/') &&
         ['login', 'register'].includes(path.split('/').pop()) &&
         response.ok()
      )
         signedOut = false;
      const guestRead =
         ['/api/auth/portal/me', '/api/auth/portal/refresh'].includes(path) ||
         (signedOut &&
            response.request().method() === 'GET' &&
            [
               '/api/fa/bon3-bank/menus',
               '/api/portal/bon3-bank/service-category',
               '/api/fa/bon3-bank/pages/profile/rendered'
            ].includes(path));
      if (status >= 400 && !(status === 401 && guestRead))
         errors.push(status + ' ' + path);
   });
}

export async function expectPhoneLayout(page, width, dashboard = false) {
   const viewport = page.viewportSize();
   const surface = page.locator(
      dashboard ? '.app-shell' : 'b3w-bank-demo-auth'
   );
   const box = await surface.boundingBox();
   expect(Math.abs(box.width - width)).toBeLessThanOrEqual(2);
   expect(
      Math.abs(box.x + box.width / 2 - viewport.width / 2)
   ).toBeLessThanOrEqual(1);
   if (width < viewport.width) {
      const frame = await page.locator('mb-app-root').boundingBox();
      expect(frame.height).toBeCloseTo(844, 0);
      expect(frame.y + frame.height / 2).toBeCloseTo(viewport.height / 2, 0);
   }
   if (dashboard) {
      const navigation = page.locator('.mobile-bottom-nav');
      await expect(navigation).toBeVisible();
      const bar = await navigation.boundingBox();
      expect(bar.x).toBeGreaterThanOrEqual(box.x - 1);
      expect(bar.x + bar.width).toBeLessThanOrEqual(box.x + box.width + 1);
      const inset = box.y + box.height - (bar.y + bar.height);
      expect(inset).toBeGreaterThanOrEqual(0);
      expect(inset).toBeLessThanOrEqual(32);
   }
}

export async function revealWidgets(page) {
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

export async function expectDismissibleSuccessToast(page) {
   const toast = page.locator('lib-toast bon3-alert[variant="success"]').last();
   await expect(toast).toBeVisible();
   const foreground = await page
      .locator('body')
      .evaluate(body => getComputedStyle(body).color);
   await expect(toast).toHaveCSS('color', foreground);
   const frame = await page.locator('mb-app-root').boundingBox();
   const box = await toast.boundingBox();
   expect(box.x - frame.x).toBeGreaterThanOrEqual(15);
   expect(frame.x + frame.width - box.x - box.width).toBeGreaterThanOrEqual(15);
   expect(box.y).toBeGreaterThanOrEqual(frame.y);
   expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height);
   await toast.getByRole('button', { name: 'بستن', exact: true }).click();
   await expect(toast).toHaveCount(0);
}
