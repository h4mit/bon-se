import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as babel from '@babel/core';
import { minify } from 'terser';
import deduplicateInlineAssets from './deduplicate-inline-assets.mjs';
import {
   Diagnostics,
   Xliff1TranslationParser,
   makeEs2015TranslatePlugin,
   makeEs5TranslatePlugin,
   makeLocalePlugin
} from '@angular/localize/tools';

const sourcePath = resolve('dist/index.js');
const source = readFileSync(sourcePath, 'utf8');
const observabilitySourceMaps = process.env.OBSERVABILITY_SOURCEMAPS === 'true';
const inputSourceMap = observabilitySourceMaps
   ? JSON.parse(readFileSync(resolve('dist/index.js.map'), 'utf8'))
   : undefined;

await writeLocalizedBundle('fa', {}, 'ignore');

const translationPath = resolve('src/locale/messages.en.xlf');
const translationSource = readFileSync(translationPath, 'utf8');
const parser = new Xliff1TranslationParser();
const analysis = parser.analyze(translationPath, translationSource);
if (!analysis.canParse) {
   throw new Error(analysis.diagnostics.formatDiagnostics('Invalid XLIFF'));
}
const bundle = parser.parse(translationPath, translationSource, analysis.hint);
if (bundle.diagnostics.hasErrors) {
   throw new Error(bundle.diagnostics.formatDiagnostics('Invalid XLIFF'));
}
await writeLocalizedBundle('en', bundle.translations, 'error');

async function writeLocalizedBundle(locale, translations, missingTranslation) {
   const diagnostics = new Diagnostics();
   const result = babel.transformSync(source, {
      filename: sourcePath,
      compact: true,
      inputSourceMap,
      sourceMaps: observabilitySourceMaps,
      plugins: [
         // Embedded images used more than once are stored once per bundle.
         deduplicateInlineAssets,
         makeLocalePlugin(locale),
         makeEs2015TranslatePlugin(diagnostics, translations, {
            missingTranslation
         }),
         makeEs5TranslatePlugin(diagnostics, translations, {
            missingTranslation
         })
      ]
   });

   if (diagnostics.hasErrors || !result?.code) {
      throw new Error(
         diagnostics.formatDiagnostics(
            `Failed to localize widget for ${locale}`
         )
      );
   }

   const outputDir = resolve('dist', locale);
   // Translation rewrites the minified bundle. Optimize the final localized
   // program too, and chain its map back to the original widget sources.
   const localized = await minify(result.code, {
      ecma: 2020,
      compress: { passes: 3 },
      format: { comments: false },
      sourceMap: observabilitySourceMaps
         ? {
              content: result.map,
              filename: `${locale}/index.js`,
              includeSources: true,
              asObject: true
           }
         : false
   });
   if (!localized.code) throw new Error(`Empty localized bundle for ${locale}`);
   mkdirSync(outputDir, { recursive: true });
   writeFileSync(resolve(outputDir, 'index.js'), localized.code, 'utf8');
   if (observabilitySourceMaps) {
      if (!localized.map) {
         throw new Error(`Missing localized sourcemap for ${locale}`);
      }
      writeFileSync(
         resolve(outputDir, 'index.js.map'),
         JSON.stringify(localized.map),
         'utf8'
      );
   }
}
