import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export async function startTestBank(t) {
   const directory = await mkdtemp(join(tmpdir(), 'bon3-bank-e2e-'));
   const script = fileURLToPath(new URL('./server.mjs', import.meta.url));
   const child = spawn(process.execPath, [script], {
      env: {
         ...process.env,
         BANK_DEMO_HOST: 'bank.localhost',
         BANK_DEMO_CERT: '',
         BANK_DEMO_KEY: '',
         BANK_DEMO_PORT: '0',
         BANK_DEMO_DB: join(directory, 'bank.sqlite')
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
         if (origin) return origin[0];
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
