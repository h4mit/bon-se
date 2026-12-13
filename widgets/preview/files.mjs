import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
   buildOneWidget,
   ensurePreviewRuntime,
   previewDir,
   previewRuntimeFile
} from '../demo/build-one.mjs';

const root = new URL('../../', import.meta.url);
const fonts =
   'libs/platform/ui/src/lib/fonts/yekan-bakh-fa-num/YekanBakhFaNum-';
const assets = new Map([
   ['/client.js', ['widgets/preview/client.js', 'text/javascript']],
   ['/preview.css', ['widgets/preview/preview.css', 'text/css']],
   ['/catalog.css', ['widgets/preview/catalog.css', 'text/css']],
   ['/stage.css', ['widgets/preview/stage.css', 'text/css']],
   ['/assets/logo.svg', ['logos/Bon3-Symbol.svg', 'image/svg+xml']],
   ['/logos/Bon3-Symbol.svg', ['logos/Bon3-Symbol.svg', 'image/svg+xml']],
   ['/logos/Bon3-Persian.svg', ['logos/Bon3-Persian.svg', 'image/svg+xml']],
   ['/logos/Bon3-Latin.svg', ['logos/Bon3-Latin.svg', 'image/svg+xml']],
   ['/favicon.ico', ['logos/Bon3-Symbol.svg', 'image/svg+xml']],
   ['/assets/regular.woff2', [fonts + 'Regular.woff2', 'font/woff2']],
   ['/assets/bold.woff2', [fonts + 'Bold.woff2', 'font/woff2']]
]);
const building = new Map();

export async function previewFile(path, available) {
   const asset = assets.get(path);
   if (asset) return [asset[1], await readFile(new URL(asset[0], root))];
   const source = available.find(item => path === '/source/' + item.key);
   if (source) {
      const entry = source.entry ?? 'accounts/accounts.ts';
      return [
         'text/plain; charset=utf-8',
         await readFile(new URL('widgets/' + entry, root))
      ];
   }
   const widget = available.find(
      item => path === '/bank-widgets/' + item.key + '.js'
   );
   if (widget) {
      if (!building.has(widget.key))
         building.set(
            widget.key,
            buildOneWidget(widget).finally(() => building.delete(widget.key))
         );
      await building.get(widget.key);
      return [
         'text/javascript',
         await readFile(join(previewDir, widget.key + '.js'))
      ];
   }
   const runtime = path.match(
      /^\/widget-runtime\/(chunks\/[\w-]+\.js|[\w.-]+\.js)$/
   )?.[1];
   if (
      runtime &&
      (runtime === previewRuntimeFile || runtime.startsWith('chunks/')) &&
      available.some(item => item.framework === 'Angular')
   ) {
      const dir = await ensurePreviewRuntime();
      return ['text/javascript', await readFile(join(dir, runtime))];
   }
   return undefined;
}
