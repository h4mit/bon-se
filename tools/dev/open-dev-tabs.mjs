import { execFileSync, spawn } from 'node:child_process';
import { platform } from 'node:os';

const DEFAULT_URLS = [
   'http://127.0.0.1:4200/metabank/fa/dashboard',
   'http://127.0.0.1:4303/login'
];

const urls = (process.env.METABASE_DEV_URLS ?? DEFAULT_URLS.join(','))
   .split(',')
   .map(url => url.trim())
   .filter(Boolean);
const readyUrls = (
   process.env.METABASE_DEV_READY_URLS ??
   [...urls, 'http://127.0.0.1:4301/api/fa/metabank/config'].join(',')
)
   .split(',')
   .map(url => url.trim())
   .filter(Boolean);

const timeoutMs = Number(process.env.METABASE_DEV_OPEN_TIMEOUT_MS ?? 120000);
const startedAt = Date.now();

await Promise.all(readyUrls.map(waitForUrl));
openUrls(urls);

async function waitForUrl(url) {
   while (Date.now() - startedAt < timeoutMs) {
      try {
         const controller = new AbortController();
         const timeout = setTimeout(() => controller.abort(), 2000);
         const response = await fetch(url, { signal: controller.signal });
         clearTimeout(timeout);

         if (response.ok || response.status < 500) {
            return;
         }
      } catch {
         // Dev servers are still booting.
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
   }

   throw new Error(`Timed out waiting for dev URL: ${url}`);
}

function openUrls(targetUrls) {
   const browser = process.env.METABASE_DEV_BROWSER ?? 'auto';
   const candidates =
      browser === 'auto'
         ? browserCandidates()
         : [{ command: browser, args: [], multi: true }];

   for (const candidate of candidates) {
      if (!isAvailable(candidate.command)) continue;

      const batches = candidate.multi
         ? [targetUrls]
         : targetUrls.map(url => [url]);

      for (const batch of batches) {
         const child = spawn(candidate.command, [...candidate.args, ...batch], {
            detached: true,
            stdio: 'ignore'
         });
         child.unref();
      }

      console.log(`opened dev tabs: ${targetUrls.join(', ')}`);
      return;
   }

   console.warn(
      `could not open browser automatically: ${targetUrls.join(', ')}`
   );
}

function browserCandidates() {
   if (platform() === 'darwin') {
      return [
         { command: 'open', args: ['-a', 'Google Chrome'], multi: true },
         { command: 'open', args: [], multi: true }
      ];
   }

   if (platform() === 'win32') {
      return [{ command: 'cmd', args: ['/c', 'start', ''], multi: false }];
   }

   return [
      { command: 'google-chrome', args: [], multi: true },
      { command: 'google-chrome-stable', args: [], multi: true },
      { command: 'chromium-browser', args: [], multi: true },
      { command: 'chromium', args: [], multi: true },
      { command: 'xdg-open', args: [], multi: false }
   ];
}

function isAvailable(command) {
   if (platform() === 'win32' && command === 'cmd') return true;

   try {
      execFileSync(platform() === 'win32' ? 'where' : 'which', [command], {
         stdio: 'ignore'
      });
      return true;
   } catch {
      return false;
   }
}
