import {
   copyFileSync,
   existsSync,
   mkdirSync,
   readFileSync,
   writeFileSync
} from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const manifest = JSON.parse(readFileSync('widget.manifest.json', 'utf8'));
const required = [
   'schemaVersion',
   'widgetId',
   'version',
   'elementTag',
   'entry'
];
const missing = required.filter(key => !manifest[key]);

if (missing.length) {
   throw new Error(`Missing widget manifest fields: ${missing.join(', ')}`);
}

if (manifest.schemaVersion !== 1) {
   throw new Error('widget manifest schemaVersion must be 1');
}

if (!['content', 'authentication'].includes(manifest.kind ?? 'content')) {
   throw new Error('widget manifest kind must be content or authentication');
}

// localize-widget writes these two bundles and pack publishes them by locale.
if (
   manifest.kind === 'authentication' &&
   (manifest.locales?.fa !== 'fa/index.js' ||
      manifest.locales?.en !== 'en/index.js' ||
      Object.keys(manifest.locales).length !== 2)
) {
   throw new Error(
      'Authentication releases require exactly fa/index.js and en/index.js in manifest.locales'
   );
}

if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(manifest.version)) {
   throw new Error('version must be semantic, e.g. 1.2.0');
}

if (!/^b3w-[a-z0-9-]+$/.test(manifest.elementTag)) {
   throw new Error('elementTag must look like b3w-loan-overview');
}

if (
   manifest.runtime?.id !== 'bon3-angular' ||
   manifest.runtime.version !== '3.0.0'
) {
   throw new Error(
      'runtime must match the supported Bon3 runtime: bon3-angular@3.0.0'
   );
}

const widgetName = manifest.elementTag.replace(/^b3w-/, '');
const expectedWidgetId = `${widgetName}-${manifest.version}`;
if (manifest.widgetId !== expectedWidgetId) {
   throw new Error(
      `widgetId must match <widget-name>-<version>: ${expectedWidgetId}`
   );
}

if (manifest.globalName && !/^[A-Za-z_$][\w$]*$/.test(manifest.globalName)) {
   throw new Error('globalName must be a valid JavaScript identifier');
}

// Widget releases contain their own entry only; shared dependency artifacts
// are generated and served by the host's build from installed packages.
for (const path of ['dist/widget-runtime', 'dist/chunks']) {
   if (existsSync(path)) {
      throw new Error(
         `Shared runtime chunks must not be copied into the widget: ${path}`
      );
   }
}

if (!existsSync(`dist/${manifest.entry}`)) {
   throw new Error(`Build entry not found: dist/${manifest.entry}`);
}

if (process.env.OBSERVABILITY_SOURCEMAPS === 'true') {
   const observableEntries = new Set([
      manifest.entry,
      ...Object.values(manifest.locales ?? {})
   ]);
   for (const entry of observableEntries) {
      validatePrivateSourceMap(`dist/${entry}.map`, entry);
   }
}

for (const [locale, entry] of Object.entries(manifest.locales ?? {})) {
   if (!existsSync(`dist/${entry}`)) {
      throw new Error(`Localized entry not found for ${locale}: dist/${entry}`);
   }
}

mkdirSync('dist', { recursive: true });
copyFileSync('widget.manifest.json', 'dist/widget.manifest.json');

const integrity = Object.fromEntries(
   Object.entries(manifest.locales ?? {}).map(([locale, entry]) => [
      locale,
      `sha256-${createHash('sha256')
         .update(readFileSync(`dist/${entry}`))
         .digest('base64')}`
   ])
);
writeFileSync(
   'dist/widget-release.json',
   JSON.stringify(
      {
         widgetId: manifest.widgetId,
         schemaVersion: manifest.schemaVersion,
         runtime: manifest.runtime,
         version: manifest.version,
         elementTag: manifest.elementTag,
         displayName: manifest.displayName,
         kind: manifest.kind ?? 'content',
         globalName: manifest.globalName,
         entry: manifest.entry,
         locales: manifest.locales,
         integrity:
            Object.keys(integrity).length > 0
               ? integrity
               : `sha256-${createHash('sha256')
                    .update(readFileSync(`dist/${manifest.entry}`))
                    .digest('base64')}`
      },
      null,
      2
   )
);

const baseName = manifest.widgetId;
const destJsPath = join('dist', `${baseName}.js`);
const destReleasePath = join('dist', `${baseName}.release.json`);

try {
   copyFileSync(join('dist', manifest.entry), destJsPath);
   copyFileSync(join('dist', 'widget-release.json'), destReleasePath);
   console.log(
      `✔ created local build artifacts: ${destJsPath}, ${destReleasePath}`
   );
} catch (err) {
   console.warn(`⚠ failed to create local build artifacts: ${err.message}`);
}

console.log('✔ widget validated');

function validatePrivateSourceMap(mapPath, entry) {
   if (!existsSync(mapPath)) {
      throw new Error(`Observability sourcemap not found: ${mapPath}`);
   }

   const sourceMap = JSON.parse(readFileSync(mapPath, 'utf8'));
   const sources = Array.isArray(sourceMap.sources) ? sourceMap.sources : [];
   const sourcesContent = Array.isArray(sourceMap.sourcesContent)
      ? sourceMap.sourcesContent
      : [];
   const hasWidgetSources = sources.some(source =>
      source.includes('projects/widget/src/')
   );

   if (
      sourceMap.version !== 3 ||
      typeof sourceMap.mappings !== 'string' ||
      sourceMap.mappings.length === 0 ||
      !hasWidgetSources ||
      sourcesContent.length !== sources.length
   ) {
      throw new Error(
         'Observability sourcemap must map the final bundle to original widget sources with embedded source content'
      );
   }

   const bundle = readFileSync(`dist/${entry}`, 'utf8');
   if (sourceMap.file !== entry) {
      throw new Error(`Sourcemap file must match localized entry: ${entry}`);
   }
   if (/\/\/# sourceMappingURL=/.test(bundle)) {
      throw new Error('Private sourcemap must not be referenced by the widget');
   }
}
