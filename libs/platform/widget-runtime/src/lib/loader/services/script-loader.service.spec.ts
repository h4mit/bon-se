import { TestBed } from '@angular/core/testing';
import { BON3_WIDGET_RUNTIME } from '@bon3/widget-contracts';
import { ScriptLoaderService } from './script-loader.service';

describe('ScriptLoaderService', () => {
   afterEach(() => {
      document.head
         .querySelectorAll('script')
         .forEach(script => script.remove());
   });

   function appendedScript(): HTMLScriptElement {
      const scripts = document.head.querySelectorAll('script');
      const script = scripts.item(scripts.length - 1);
      if (!script) throw new Error('No script appended');
      return script;
   }

   it('loads widget bundles as classic scripts', async () => {
      const service = TestBed.inject(ScriptLoaderService);
      const result = service.load('/widget-runtime/widget.js');

      const script = appendedScript();
      expect(script.type).toBe('text/javascript');
      script.dispatchEvent(new Event('load'));
      await expect(result).resolves.toMatchObject({ success: true });
   });

   it('loads an ES module runtime as a module script', async () => {
      const service = TestBed.inject(ScriptLoaderService);
      const result = service.load(
         BON3_WIDGET_RUNTIME.scriptUrl,
         undefined,
         1_000,
         'module'
      );

      const script = appendedScript();
      expect(script.type).toBe('module');
      expect(script.src).toBe(
         new URL(BON3_WIDGET_RUNTIME.scriptUrl, document.baseURI).href
      );
      script.dispatchEvent(new Event('load'));
      await expect(result).resolves.toMatchObject({ success: true });
   });

   it('does not reuse a script loaded under a different integrity contract', async () => {
      const service = TestBed.inject(ScriptLoaderService);
      const first = service.load('/widgets/integrity.js', 'sha256-first');
      const script = appendedScript();
      expect(script.integrity).toBe('sha256-first');
      expect(script.crossOrigin).toBe('anonymous');
      await expect(
         service.load('/widgets/integrity.js', 'sha256-second')
      ).resolves.toMatchObject({ success: false });
      await expect(
         service.load('/widgets/integrity.js', 'sha256-first', 1000, 'module')
      ).resolves.toMatchObject({ success: false });
      expect(service.load('/widgets/integrity.js', 'sha256-first')).toBe(first);
      script.dispatchEvent(new Event('load'));
      await expect(first).resolves.toMatchObject({ success: true });
   });
});
