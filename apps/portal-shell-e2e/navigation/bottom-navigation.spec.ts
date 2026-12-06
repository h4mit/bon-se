import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { build } from 'vite';

const bundle = build({
   configFile: false,
   resolve: {
      alias: {
         '@bon3/design-system': resolve(
            __dirname,
            '../../../libs/platform/design-system/src'
         )
      }
   },
   logLevel: 'silent',
   build: {
      write: false,
      target: 'es2022',
      lib: {
         entry: resolve(__dirname, 'navigation-harness.ts'),
         formats: ['iife'],
         name: 'Bon3NavigationHarness',
         fileName: 'navigation-harness'
      }
   }
}).then(result => {
   const output = Array.isArray(result) ? result[0] : result;
   const chunk =
      'output' in output
         ? output.output.find(item => item.type === 'chunk')
         : undefined;
   if (!chunk || chunk.type !== 'chunk') {
      throw new Error('Bon3 navigation harness bundle was not generated.');
   }
   return chunk.code;
});

for (const direction of ['rtl', 'ltr'] as const) {
   test(`renders ${direction} items with native keyboard activation and selection`, async ({
      page
   }) => {
      await page.setContent(`<html dir="${direction}"><body><nav aria-label="Pages"><bon3-bottom-navigation>
         <bon3-bottom-navigation-item selected label="Home"><span slot="icon">H</span></bon3-bottom-navigation-item>
         <bon3-bottom-navigation-item label="Cards"><span slot="icon">C</span></bon3-bottom-navigation-item>
      </bon3-bottom-navigation></nav></body></html>`);
      await page.addScriptTag({ content: await bundle });
      const home = page.getByRole('button', { name: 'Home' });
      const cards = page.getByRole('button', { name: 'Cards' });
      await expect(home).toHaveAttribute('aria-current', 'page');
      await expect(cards).not.toHaveAttribute('aria-current', 'page');
      await expect(cards).toHaveCSS('direction', direction);
      await cards.focus();
      await page.keyboard.press('Enter');
      await expect(cards).toHaveAttribute('aria-current', 'page');
      await expect(home).not.toHaveAttribute('aria-current', 'page');
      await home.click();
      await expect(home).toHaveAttribute('aria-current', 'page');
      await expect(cards).not.toHaveAttribute('aria-current', 'page');
   });
}
