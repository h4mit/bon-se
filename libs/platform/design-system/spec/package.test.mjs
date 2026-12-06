import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import '@angular/compiler';

const consumer = createRequire(
   new URL('../../../../dist/design-system/package.json', import.meta.url)
);

test('publishes a matching Lit element and Angular selector for each control', async () => {
   for (const name of [
      'alert',
      'app-header',
      'bottom-navigation',
      'bottom-navigation-item',
      'button',
      'card',
      'field',
      'icon',
      'menu-item'
   ]) {
      const entry = '@bon3/design-system/' + name;
      const [element] = Object.values(
         await import(pathToFileURL(consumer.resolve(entry)).href)
      );
      const [adapter] = Object.values(
         await import(
            pathToFileURL(
               consumer.resolve('@bon3/design-system/angular/' + name)
            ).href
         )
      );
      assert.equal(customElements.get('bon3-' + name), element);
      assert.deepEqual(adapter.ɵdir.selectors, [['bon3-' + name]]);
   }
});
