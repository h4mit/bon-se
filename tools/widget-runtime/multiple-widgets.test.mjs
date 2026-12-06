import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const runtimeDirectory = 'dist/widget-runtime';
const runtimePath = `${runtimeDirectory}/bon3-angular-3.0.0.js`;
// Widgets built for runtime 3.0.0 with the current widget-kit.
const widgets = [
   {
      path: 'tools/widget-kit/angular-routing-template/dist/fa/index.js',
      tag: 'b3w-angular-routing-widget'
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
const runtime = window.Bon3WidgetRuntime;

test('exposes the shared Angular and RxJS modules', () => {
   assert.equal(runtime?.id, 'bon3-angular');
   assert.equal(runtime.version, '3.0.0');
   assert.match(runtime.dependencies.angular, /^22[.]/);
   assert.deepEqual(Object.keys(runtime.modules).sort(), [
      'angularCommon', 'angularCommonHttp', 'angularCore', 'angularCoreRxjsInterop',
      'angularElements', 'angularForms', 'angularFormsSignals', 'angularPlatformBrowser',
      'angularRouter', 'rxjs'
   ]);
   assert.equal(typeof runtime.registerWidget, 'function');
});

test('registers only requested design elements and rejects unknown names', async () => {
   assert.equal(window.customElements.get('bon3-button'), undefined);
   await Promise.all([runtime.ensureComponents(['bon3-button']), runtime.ensureComponents(['bon3-button'])]);
   assert.ok(window.customElements.get('bon3-button'));
   assert.equal(window.customElements.get('bon3-menu-item'), undefined);
   await assert.rejects(runtime.ensureComponents(['unknown-element']), /Unsupported/);
});

test('keeps the production entry minified and chunks immutable', () => {
   assert.ok(readFileSync(runtimePath, 'utf8').split('\n').length < 100);
   const directory = runtimeDirectory + '/chunks';
   const chunks = existsSync(directory) ? readdirSync(directory) : [];
   assert.ok(chunks.every(file => /-[a-f0-9]{8,}[.]js$/.test(file)));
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
      const readiness = Object.values(window.Bon3Widgets?.ready ?? {});
      assert.ok(
         readiness.length > 0,
         'widget must expose its bootstrap completion'
      );
      await Promise.all(readiness);
      for (const widget of widgets) {
         assert.ok(window.customElements.get(widget.tag));
         const first = window.document.createElement(widget.tag);
         const second = window.document.createElement(widget.tag);
         window.document.body.append(first, second);
         await new Promise(resolve => window.setTimeout(resolve, 50));
         assert.ok(first.isConnected && second.isConnected);
         assert.notEqual(first, second);
      }
   }
);
