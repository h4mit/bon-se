import {
   isChunkLoadFailure,
   recoverControlBuild
} from './recover-control-build';

const base = 'https://control.test/admin/';

function entry(name: string) {
   return `<mcp-root></mcp-root><script type="module" src="${name}"></script>`;
}

function fixture(next = 'main-BBBBBBBB.js', current = 'main-AAAAAAAA.js') {
   const doc = document.implementation.createHTMLDocument();
   doc.body.innerHTML = entry(current);
   const fetch = vi.fn(
      async () =>
         new Response(entry(next), { headers: { 'Content-Type': 'text/html' } })
   );
   const replace = vi.fn();
   const store = new Map<string, string>();
   Object.defineProperties(doc, {
      baseURI: { value: base },
      defaultView: {
         value: {
            fetch,
            location: { origin: 'https://control.test', replace },
            sessionStorage: {
               getItem: (key: string) => store.get(key) ?? null,
               setItem: (key: string, value: string) => store.set(key, value)
            }
         }
      }
   });
   const controller = new AbortController();
   const recover = (route = '/admin/change-password?lang=fa#credentials') =>
      recoverControlBuild(doc, route, controller.signal);
   return { doc, fetch, replace, recover, controller };
}

describe('Control build recovery', () => {
   it('recognizes browser module fetch errors for generated local chunks', () => {
      for (const prefix of [
         'Failed to fetch dynamically imported module',
         'error loading dynamically imported module'
      ]) {
         expect(
            isChunkLoadFailure(
               new TypeError(`${prefix}: ${base}chunk-j2LkWx3G.js`),
               base
            )
         ).toBe(true);
      }
      expect(
         isChunkLoadFailure(
            new TypeError('Importing a module script failed.'),
            base
         )
      ).toBe(true);
   });
   it('recognizes the named lazy component of an earlier Angular build', () => {
      const error = new TypeError(
         `Failed to fetch dynamically imported module: ${
            base
         }change-password-QZQM5IP4.js`
      );
      expect(isChunkLoadFailure(error, base)).toBe(true);
   });
   it('leaves API errors, ordinary exceptions and other origins alone', () => {
      for (const error of [
         new TypeError('Failed to fetch'),
         { status: 401 },
         { status: 404 },
         new Error(
            `Failed to fetch dynamically imported module: ${base}chunk-abcd.js`
         ),
         new TypeError(
            'Failed to fetch dynamically imported module: https://other.test/admin/chunk-j2LkWx3G.js'
         ),
         new TypeError(
            `Failed to fetch dynamically imported module: ${
               base
            }api/chunk-j2LkWx3G.js`
         )
      ])
         expect(isChunkLoadFailure(error, base)).toBe(false);
   });
   it('uses the intended GET navigation once when the entry fingerprint changes', async () => {
      const { recover, fetch, replace } = fixture(
         'main-BBBBBBBB.js',
         'main.js'
      );
      await recover();
      await recover('/admin/dashboard');
      expect(replace.mock.calls).toEqual([
         ['https://control.test/admin/change-password?lang=fa#credentials']
      ]);
      expect(fetch.mock.calls[0]).toEqual([
         new URL('index.html', base),
         expect.objectContaining({
            cache: 'no-store',
            mode: 'same-origin',
            redirect: 'error'
         })
      ]);
   });

   it.each(['main-AAAAAAAA.js', 'main.js'])(
      'keeps the active document for %s',
      async next => {
         const { recover, replace } = fixture(next);
         await recover();
         expect(replace).not.toHaveBeenCalled();
      }
   );
   it('preserves the document if a later navigation cancels the probe', async () => {
      const { recover, fetch, replace, controller } = fixture();
      fetch.mockImplementationOnce(async () => {
         controller.abort();
         return new Response(entry('main-BBBBBBBB.js'), {
            headers: { 'Content-Type': 'text/html' }
         });
      });
      await recover();
      expect(replace).not.toHaveBeenCalled();
   });
   it('leaves unavailable builds, other applications and API destinations alone', async () => {
      const { recover, fetch, replace } = fixture();
      for (const target of [
         '/admin/api/auth/control/login',
         '/admin/assets/icon.png',
         '/different/dashboard',
         '//outside.test/admin/dashboard'
      ])
         await recover(target);
      expect(fetch).not.toHaveBeenCalled();
      fetch.mockResolvedValueOnce(new Response('Not found', { status: 404 }));
      await recover();
      fetch.mockRejectedValueOnce(new Error('offline'));
      await recover();
      expect(replace).not.toHaveBeenCalled();
   });
});
