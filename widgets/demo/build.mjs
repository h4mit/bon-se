import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildAccounts } from '../accounts/build.mjs';
import { buildPresentation } from './presentation.mjs';
import { releaseVersion, widgets } from './catalog.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dest = fileURLToPath(new URL('../../dist/bon3-bank', import.meta.url));
await mkdir(dest, { recursive: true });
await buildPresentation(dest);
const releases = {};
for (const widget of widgets) {
   const file = join(dest, widget.key + '.js');
   if (widget.key === 'accounts') await buildAccounts(file, releaseVersion);
   else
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
   const digest = createHash('sha256')
      .update(await readFile(file))
      .digest('base64');
   releases[widget.key] = {
      widgetId: 'bon3-bank-' + widget.key + '-' + releaseVersion,
      version: releaseVersion,
      elementTag: widget.element,
      buildUrl: '/bank-widgets/' + widget.key + '.js',
      integrity: 'sha256-' + digest,
      config: {}
   };
}
await writeFile(
   join(dest, 'releases.json'),
   JSON.stringify(releases, null, 2) + '\n'
);
console.log('Built ' + widgets.length + ' Bon3 Bank widgets.');
