#!/usr/bin/env node

import {
   readFileSync,
   writeFileSync,
   readdirSync,
   mkdirSync,
   existsSync
} from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');

const LOCALES = ['en'];
const XLIFF_EXTENSIONS = ['xlf', 'xliff'];

const APP_LOCALE_DIR = join(ROOT, 'apps/portal-shell/src/locale');
const LIBS_ROOT = join(ROOT, 'libs');

function findTranslationFiles(dir, locale, excludeDir) {
   const results = [];
   for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
         if (entry.name === 'node_modules' || entry.name === 'dist') continue;
         results.push(...findTranslationFiles(full, locale, excludeDir));
      } else if (isLocaleFile(entry.name, locale) && full !== excludeDir) {
         results.push(full);
      }
   }
   return results;
}

function isLocaleFile(fileName, locale) {
   return XLIFF_EXTENSIONS.some(
      ext => fileName === `messages.${locale}.${ext}`
   );
}

function extractTransUnits(xlf) {
   return [...xlf.matchAll(/<trans-unit[\s\S]*?<\/trans-unit>/g)].map(
      m => m[0]
   );
}

function extractId(unit) {
   return unit.match(/\sid="([^"]+)"/)?.[1] ?? null;
}

function normaliseIndent(unit) {
   return unit
      .split('\n')
      .map(line => line.trimStart())
      .join('\n      ')
      .replace(/\s+$/, '');
}

const argLocale = process.argv[2] === '--locale' ? process.argv[3] : null;
const targetLocales = argLocale ? [argLocale] : LOCALES;

for (const locale of targetLocales) {
   mkdirSync(APP_LOCALE_DIR, { recursive: true });
   const outputFile = join(APP_LOCALE_DIR, `messages.${locale}.xlf`);

   const libFiles = findTranslationFiles(LIBS_ROOT, locale, outputFile);

   const appPartial = XLIFF_EXTENSIONS.map(ext =>
      join(APP_LOCALE_DIR, `messages.app.${locale}.${ext}`)
   ).find(existsSync);
   const sources = appPartial ? [...libFiles, appPartial] : libFiles;

   const units = new Map();

   for (const file of sources) {
      const content = readFileSync(file, 'utf-8');
      for (const unit of extractTransUnits(content)) {
         const id = extractId(unit);
         if (!id) continue;
         if (units.has(id)) {
            console.warn(
               `⚠  Duplicate translation ID "${id}" — found again in ${file}`
            );
            process.exitCode = 1;
         } else {
            units.set(id, normaliseIndent(unit));
         }
      }
   }

   const body = [...units.values()].map(u => `      ${u}`).join('\n\n');

   const merged = `<?xml version="1.0" encoding="UTF-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">
  <file source-language="fa" target-language="${locale}" datatype="plaintext" original="ng2.template">
    <body>
${body}
    </body>
  </file>
</xliff>
`;

   writeFileSync(outputFile, merged, 'utf-8');
   console.log(
      `✓  [${locale}] Merged ${units.size} units → ${outputFile.replace(ROOT + '/', '')}`
   );
}
