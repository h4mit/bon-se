import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
   formatDiagnostics,
   performCompilation,
   readConfiguration
} from '@angular/compiler-cli';
import { build } from 'esbuild';
import ts from 'typescript';

export async function buildAccounts(outfile, releaseVersion) {
   const output = await mkdtemp(join(tmpdir(), 'bon3-bank-ngc-'));
   try {
      const filename = fileURLToPath(
         new URL('./tsconfig.json', import.meta.url)
      );
      const config = readConfiguration(filename, { outDir: output });
      const { diagnostics } = performCompilation({
         rootNames: config.rootNames,
         options: config.options
      });
      const errors = [...config.errors, ...diagnostics].filter(
         item => item.category === ts.DiagnosticCategory.Error
      );
      if (errors.length) throw new Error(formatDiagnostics(errors));
      await build({
         entryPoints: [join(output, 'index.js')],
         outfile,
         bundle: true,
         minify: true,
         format: 'iife',
         target: 'es2022',
         define: {
            ngDevMode: 'false',
            ngJitMode: 'false',
            __BON3_BANK_RELEASE__: JSON.stringify(releaseVersion)
         },
         plugins: [
            {
               name: 'bon3-angular-runtime',
               setup(builder) {
                  builder.onResolve({ filter: /^@angular\/core$/ }, () => ({
                     path: 'core',
                     namespace: 'bon3-runtime'
                  }));
                  builder.onLoad(
                     { filter: /.*/, namespace: 'bon3-runtime' },
                     () => ({
                        contents:
                           'module.exports = window.Bon3WidgetRuntime.modules.angularCore;'
                     })
                  );
               }
            }
         ]
      });
   } finally {
      await rm(output, { recursive: true, force: true });
   }
}
