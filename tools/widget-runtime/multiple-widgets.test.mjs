import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const runtimeDirectory = 'dist/widget-runtime';
const runtimePath = `${runtimeDirectory}/metabase-angular-2.0.0.js`;
const teyfPackage = JSON.parse(
   readFileSync('node_modules/@teyf/design-system/package.json', 'utf8')
);
// Widgets built for runtime 2.0.0 with the current widget-kit (sibling checkout).
const widgets = [
   {
      path: '../Widgets/widget-kit/dist/fa/index.js',
      tag: 'mbw-angular-routing-widget'
   }
];

// The runtime is an ES module: import it in Node against a jsdom page, the
// way a browser runs it before any widget script.
const dom = new JSDOM(
   '<!doctype html><html><head></head><body></body></html>',
   {
      runScripts: 'dangerously',
      url: 'http://localhost/'
   }
);
const { window } = dom;
window.matchMedia = query => ({
   matches: false,
   media: query,
   onchange: null,
   addListener() {},
   removeListener() {},
   addEventListener() {},
   removeEventListener() {},
   dispatchEvent() {
      return false;
   }
});
window.requestAnimationFrame = callback =>
   window.setTimeout(() => callback(window.performance.now()), 0);
window.cancelAnimationFrame = handle => window.clearTimeout(handle);
window.IntersectionObserver = class {
   observe() {}
   unobserve() {}
   disconnect() {}
   takeRecords() {
      return [];
   }
};
window.ResizeObserver = class {
   observe() {}
   unobserve() {}
   disconnect() {}
};
window.HTMLElement.prototype.scrollTo = () => {};
// Expose the page's DOM to the Node module graph, so Angular (imported through
// the runtime) creates jsdom events and elements, not Node's own classes.
for (const key of [
   'window',
   'document',
   'navigator',
   'location',
   'customElements',
   'getComputedStyle',
   'requestAnimationFrame',
   'cancelAnimationFrame',
   'matchMedia',
   'Node',
   'Element',
   'HTMLElement',
   'Document',
   'DocumentFragment',
   'ShadowRoot',
   'CSSStyleSheet',
   'HTMLTemplateElement',
   'TreeWalker',
   'NodeFilter',
   'Text',
   'Comment',
   'Event',
   'CustomEvent',
   'EventTarget',
   'UIEvent',
   'MouseEvent',
   'KeyboardEvent',
   'FocusEvent',
   'InputEvent',
   'MutationObserver',
   'IntersectionObserver',
   'ResizeObserver'
]) {
   Object.defineProperty(globalThis, key, {
      value: window[key],
      configurable: true,
      writable: true
   });
}
await import(pathToFileURL(runtimePath).href);
const runtime = window.MetaBaseWidgetRuntime;

test('exposes Angular, RxJS, Angular forms and lazy Teyf component loaders', () => {
   assert.equal(runtime?.id, 'metabase-angular');
   assert.equal(runtime?.version, '2.0.0');
   assert.deepEqual(Object.keys(runtime.modules).sort(), [
      'angularCommon',
      'angularCommonHttp',
      'angularCore',
      'angularCoreRxjsInterop',
      'angularElements',
      'angularForms',
      'angularFormsSignals',
      'angularPlatformBrowser',
      'angularRouter',
      'rxjs',
      'teyf',
      'teyfAngular'
   ]);
   const components = Object.keys(teyfPackage.exports).filter(key =>
      /^\.\/(?:base|banking|features)\//.test(key)
   );
   assert.equal(Object.keys(runtime.modules.teyf).length, components.length);
   assert.equal(typeof runtime.modules.teyf['base/button'], 'function');
   assert.equal(runtime.dependencies.teyf, teyfPackage.version);
   assert.equal(
      runtime.modules.teyfAngular.button,
      undefined,
      'adapters are lazy too'
   );
   assert.equal(typeof runtime.runWidget, 'function');
});

test('provides the Teyf page theme once', () => {
   assert.equal(
      window.document.querySelectorAll('[data-teyf-theme]').length,
      1
   );
});

test('registers no Teyf components during runtime startup', () => {
   assert.equal(window.customElements.get('teyf-button'), undefined);
   assert.equal(window.customElements.get('teyf-alert'), undefined);
});

test('keeps the entry minified, with Teyf only in content-hashed chunks', () => {
   const entry = readFileSync(runtimePath, 'utf8');
   // Generated browser artifacts must keep their production minification.
   assert.ok(entry.split('\n').length < 100, 'runtime entry is not minified');
   // Widget element registration is now shared too. The startup test proves
   // that Teyf components still remain unregistered until requested.
   assert.doesNotMatch(entry, /class \w+ extends \w*LitElement/);
   const chunks = readdirSync(`${runtimeDirectory}/chunks`);
   assert.ok(chunks.length > 50);
   // nginx caches `-<8+ hex>.js` files as immutable.
   assert.deepEqual(
      chunks.filter(file => !/-[a-f0-9]{8,}\.js$/.test(file)),
      []
   );
   for (const chunk of chunks) {
      assert.doesNotMatch(
         readFileSync(`${runtimeDirectory}/chunks/${chunk}`, 'utf8'),
         /Lit is in dev mode/,
         `${chunk} ships Lit's development build`
      );
   }
});

test(
   'loads independently built widgets against one shared runtime',
   {
      skip:
         widgets.some(widget => !existsSync(widget.path)) &&
         'widget dist not built'
   },
   async () => {
      for (const widget of widgets) {
         window.eval(readFileSync(widget.path, 'utf8'));
      }
      const readiness = Object.values(window.MetaBaseWidgets?.ready ?? {});
      assert.ok(
         readiness.length > 0,
         'widget must expose its bootstrap completion'
      );
      await Promise.all(readiness);
      assert.ok(window.customElements.get('teyf-button'));
      assert.ok(window.customElements.get('teyf-alert'));

      for (const widget of widgets) {
         assert.ok(
            window.customElements.get(widget.tag),
            `${widget.tag} missing`
         );
      }

      const [{ tag }] = widgets;
      const first = window.document.createElement(tag);
      const second = window.document.createElement(tag);
      window.document.body.append(first, second);
      await new Promise(resolve => window.setTimeout(resolve, 50));

      assert.ok(first.isConnected);
      assert.ok(second.isConnected);
      assert.notEqual(first, second);
   }
);
