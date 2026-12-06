import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { build } from 'vite';

const VALID_LOTTIE = `data:application/zip+dotlottie;base64,${Buffer.from(
   zipSync(
      {
         'manifest.json': strToU8(
            JSON.stringify({ animations: [{ id: 'main' }] })
         ),
         'animations/main.json': strToU8(
            JSON.stringify({
               v: '5.7.0',
               fr: 30,
               ip: 0,
               op: 12,
               w: 24,
               h: 24,
               layers: []
            })
         )
      },
      { level: 0 }
   )
).toString('base64')}`;
const BROKEN_LOTTIE = 'data:application/zip+dotlottie;base64,AAAA';
const STATIC_ICON =
   '<img src="data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E" alt="" />';

const bundle = build({
   configFile: false,
   logLevel: 'silent',
   build: {
      write: false,
      target: 'es2022',
      lib: {
         entry: resolve(__dirname, 'teyf-navigation-harness.ts'),
         formats: ['iife'],
         name: 'TeyfNavigationHarness',
         fileName: 'teyf-navigation-harness'
      }
   }
}).then(result => {
   const output = Array.isArray(result) ? result[0] : result;
   const chunk =
      'output' in output
         ? output.output.find(item => item.type === 'chunk')
         : undefined;
   if (!chunk || chunk.type !== 'chunk') {
      throw new Error('Teyf navigation harness bundle was not generated.');
   }
   return chunk.code;
});

async function loadElement(page: Page): Promise<void> {
   await page.goto('about:blank');
   await page.addScriptTag({ content: await bundle });
   await page.evaluate(() =>
      customElements.whenDefined('teyf-bottom-navigation')
   );
}

async function mountNavigation(
   page: Page,
   items: {
      id: string;
      label: string;
      icon: string;
      lottie?: string;
      isCenter?: boolean;
   }[]
): Promise<void> {
   await page.evaluate(async navItems => {
      const navigation = document.createElement(
         'teyf-bottom-navigation'
      ) as HTMLElement & {
         items: typeof navItems;
         updateComplete: Promise<boolean>;
      };
      navigation.items = navItems;
      document.body.append(navigation);
      await navigation.updateComplete;
   }, items);
}

async function animationEvents(page: Page): Promise<string[]> {
   return page.evaluate(
      () =>
         (window as unknown as { navHarness: { events: string[] } }).navHarness
            .events
   );
}

test.beforeEach(async ({ page }) => {
   await page.emulateMedia({ reducedMotion: 'no-preference' });
   await loadElement(page);
});

test('touch selects an item, plays its .lottie, and retains an old image icon', async ({
   page
}) => {
   await mountNavigation(page, [
      {
         id: '/home',
         label: 'Home',
         icon: '<span>Home</span>',
         lottie: VALID_LOTTIE,
         isCenter: true
      },
      { id: '/cards', label: 'Cards', icon: STATIC_ICON }
   ]);
   const navigation = page.locator('teyf-bottom-navigation');
   await expect.poll(() => animationEvents(page)).toContain('load');
   await expect(
      navigation.locator('button[data-id="/cards"] img')
   ).toBeAttached();

   await navigation.locator('button[data-id="/home"]').tap();
   await expect.poll(() => animationEvents(page)).toContain('play');
   await expect(navigation.locator('button[data-id="/home"]')).toHaveAttribute(
      'aria-current',
      'page'
   );

   await navigation.locator('button[data-id="/cards"]').tap();
   await expect(navigation.locator('button[data-id="/cards"]')).toHaveAttribute(
      'aria-current',
      'page'
   );
   await expect(
      navigation.locator('button[data-id="/home"]')
   ).not.toHaveAttribute('aria-current', 'page');
});

test('a broken .lottie keeps the static fallback and does not start an animation', async ({
   page
}) => {
   const warnings: string[] = [];
   page.on('console', message => {
      if (message.type() === 'warning') warnings.push(message.text());
   });
   await mountNavigation(page, [
      {
         id: '/broken',
         label: 'Broken',
         icon: '<span>Fallback</span>',
         lottie: BROKEN_LOTTIE
      }
   ]);
   const navigation = page.locator('teyf-bottom-navigation');
   await expect
      .poll(() =>
         warnings.some(message => message.includes('could not be loaded'))
      )
      .toBe(true);
   await expect(
      navigation.locator('button[data-id="/broken"] .static')
   ).toContainText('Fallback');
   expect(await animationEvents(page)).not.toContain('load');
});

test('an empty menu and repeated mount/unmount clean up every animation', async ({
   page
}) => {
   await mountNavigation(page, [
      {
         id: '/home',
         label: 'Home',
         icon: '<span>Home</span>',
         lottie: VALID_LOTTIE
      }
   ]);
   await expect.poll(() => animationEvents(page)).toContain('load');
   await page.evaluate(async () => {
      const navigation = document.querySelector(
         'teyf-bottom-navigation'
      ) as HTMLElement & {
         items: unknown[];
         updateComplete: Promise<boolean>;
      };
      navigation.items = [];
      await navigation.updateComplete;
   });
   await expect(page.locator('teyf-bottom-navigation button')).toHaveCount(0);
   await expect.poll(() => animationEvents(page)).toContain('destroy');

   await page
      .locator('teyf-bottom-navigation')
      .evaluate(element => element.remove());
   for (let cycle = 0; cycle < 2; cycle += 1) {
      await mountNavigation(page, [
         {
            id: '/home',
            label: 'Home',
            icon: '<span>Home</span>',
            lottie: VALID_LOTTIE
         }
      ]);
      await expect
         .poll(
            async () =>
               (await animationEvents(page)).filter(event => event === 'load')
                  .length
         )
         .toBe(cycle + 2);
      await page
         .locator('teyf-bottom-navigation')
         .evaluate(element => element.remove());
      await expect
         .poll(
            async () =>
               (await animationEvents(page)).filter(
                  event => event === 'destroy'
               ).length
         )
         .toBe(cycle + 2);
   }
});
