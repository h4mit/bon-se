import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { widgets, releaseVersion } from './catalog.mjs';
import { ensurePreviewRuntime, previewDir } from './preview-runtime.mjs';

export {
   ensurePreviewRuntime,
   previewDir,
   previewRuntimeDir,
   previewRuntimeFile
} from './preview-runtime.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

export async function buildOneWidget(widget, outputDir = previewDir) {
   await mkdir(outputDir, { recursive: true });
   const stage = await mkdtemp(join(outputDir, '.build-'));
   const filename = widget.key + '.js';
   const file = join(stage, filename);
   try {
      if (widget.key === 'accounts') {
         const { buildAccounts } = await import('../accounts/build.mjs');
         await buildAccounts(file, releaseVersion);
      } else {
         await build({
            entryPoints: [join(root, widget.entry)],
            outfile: file,
            format: 'iife',
            bundle: true,
            platform: 'browser',
            minify: true,
            legalComments: 'eof',
            jsx: 'automatic',
            target: 'es2022',
            loader: { '.css': 'text' },
            define: {
               __BON3_BANK_RELEASE__: JSON.stringify(releaseVersion),
               'process.env.NODE_ENV': '"production"',
               __VUE_OPTIONS_API__: 'false',
               __VUE_PROD_DEVTOOLS__: 'false',
               __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false'
            }
         });
      }
      const digest = createHash('sha256')
         .update(await readFile(file))
         .digest('base64');
      await rename(file, join(outputDir, filename));
      return {
         widgetId: 'bon3-bank-' + widget.key + '-' + releaseVersion,
         version: releaseVersion,
         elementTag: widget.element,
         buildUrl: '/bank-widgets/' + filename,
         integrity: 'sha256-' + digest,
         config: {}
      };
   } finally {
      await rm(stage, { recursive: true, force: true });
   }
}

if (import.meta.main) {
   const widget = widgets.find(item => item.key === process.argv[2]);
   if (!widget || process.argv.length !== 3) {
      console.error(
         'Choose one widget: ' + widgets.map(item => item.key).join(', ')
      );
      process.exitCode = 1;
   } else {
      await buildOneWidget(widget);
      if (widget.framework === 'Angular') await ensurePreviewRuntime();
      console.log(join(previewDir, widget.key + '.js'));
   }
}
