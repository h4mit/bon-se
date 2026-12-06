import { minify } from 'terser';
import { runInNewContext } from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';
import { deduplicateSource as transform } from '../scripts/deduplicate-inline-assets.mjs';

const asset = `data:image/webp;base64,${'abcd'.repeat(128)}`;
const literal = JSON.stringify(asset);

function run(code: string): Record<string, unknown> {
   const context: Record<string, unknown> = {};
   runInNewContext(code.replaceAll('globalThis.', 'this.'), context);
   return context;
}

describe('deduplicateInlineAssets', () => {
   // Loading Babel the first time takes seconds on a cold CI runner; do it
   // once here so each test's own 5 s limit measures the plugin alone.
   beforeAll(async () => {
      await transform('void 0;');
   }, 60_000);

   it('shares an asset across nested templates and survives minification', async () => {
      const source = `globalThis.result = (function () {
         const _inlineAsset = 'existing binding';
         return [() => ${literal}, () => ${literal}, _inlineAsset];
      })();`;
      const optimized =
         (
            await minify(await transform(source), {
               compress: { passes: 3 }
            })
         ).code ?? '';
      expect(optimized.split(asset)).toHaveLength(2);
      const result = run(optimized).result as [
         () => string,
         () => string,
         string
      ];
      expect(result[0]()).toBe(asset);
      expect(result[1]()).toBe(asset);
      expect(result[2]).toBe('existing binding');
   });

   it('keeps separate factories isolated and leaves unique assets alone', async () => {
      const code = await transform(
         `globalThis.first = (function () { return [${literal}, ${literal}]; })();
         globalThis.second = (function () { return [${literal}, ${literal}]; })();`
      );
      expect(code.split(asset)).toHaveLength(3);
      const context = run(code);
      expect((context.first as string[])[0]).toBe(asset);
      expect((context.second as string[])[1]).toBe(asset);
      expect(
         await transform(`(function () { return ${literal}; })();`)
      ).not.toContain('const');
   });

   it('keeps SVG bytes with URL delimiters, quotes and Unicode', async () => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg"><text>متن # ? % ' "</text></svg>`;
      const url = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
      const result = run(
         await transform(
            `globalThis.result = (function () { return ${JSON.stringify(url)}; })();`
         )
      ).result as string;
      expect(decodeURIComponent(result.split(',')[1] ?? '')).toBe(svg);
      expect(/[\s"#?]/.test(result)).toBe(false);
   });
});
