import {
   existsSync,
   readFileSync,
   readdirSync,
   rmSync,
   writeFileSync
} from 'node:fs';
import { Buffer } from 'node:buffer';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import type { Rollup } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import * as sass from 'sass';
import teyfUtilities from '@teyf/design-system/postcss';
import { createTeyfExternals } from '@teyf/angular/build';

const root = fileURLToPath(new URL('.', import.meta.url));
const manifest = JSON.parse(
   readFileSync(new URL('widget.manifest.json', import.meta.url), 'utf8')
) as {
   globalName: string;
   elementTag: string;
   widgetId: string;
   runtime: { id: string; version: string };
};
// Same proxyConfig format and file used by apps/portal-shell and
// apps/metabase-control-portal; override the target for a non-default local
// Control port with WIDGET_DEV_API_PROXY_TARGET.
// proxy.local.conf.json is a gitignored per-developer override that wins
// over proxy.conf.json when present.
const localProxyConfig = new URL('proxy.local.conf.json', import.meta.url);
const proxyConfig = JSON.parse(
   readFileSync(
      existsSync(localProxyConfig)
         ? localProxyConfig
         : new URL('proxy.conf.json', import.meta.url),
      'utf8'
   )
) as Record<
   string,
   {
      target: string;
      secure: boolean;
      changeOrigin: boolean;
      headers?: Record<string, string>;
   }
>;
const apiProxy = proxyConfig['/api'];
if (apiProxy && process.env.WIDGET_DEV_API_PROXY_TARGET) {
   apiProxy.target = process.env.WIDGET_DEV_API_PROXY_TARGET;
}

const sharedRuntimeGlobals: Record<string, string> = {
   '@angular/common': 'MetaBaseWidgetRuntime.modules.angularCommon',
   '@angular/common/http': 'MetaBaseWidgetRuntime.modules.angularCommonHttp',
   '@angular/core': 'MetaBaseWidgetRuntime.modules.angularCore',
   '@angular/core/rxjs-interop':
      'MetaBaseWidgetRuntime.modules.angularCoreRxjsInterop',
   '@angular/elements': 'MetaBaseWidgetRuntime.modules.angularElements',
   '@angular/forms': 'MetaBaseWidgetRuntime.modules.angularForms',
   '@angular/forms/signals':
      'MetaBaseWidgetRuntime.modules.angularFormsSignals',
   '@angular/localize/init': 'MetaBaseWidgetRuntime',
   '@angular/platform-browser':
      'MetaBaseWidgetRuntime.modules.angularPlatformBrowser',
   '@angular/router': 'MetaBaseWidgetRuntime.modules.angularRouter',
   rxjs: 'MetaBaseWidgetRuntime.modules.rxjs',
   'rxjs/operators': 'MetaBaseWidgetRuntime.modules.rxjs'
};

const teyf = createTeyfExternals({
   adapters: 'MetaBaseWidgetRuntime.modules.teyfAngular',
   components: 'MetaBaseWidgetRuntime.modules.teyf',
   prepare: 'MetaBaseWidgetRuntime.runWidget',
   widgetId: manifest.widgetId,
   globalName: manifest.globalName
});

const isSharedRuntimeDependency = (id: string): boolean =>
   Object.hasOwn(sharedRuntimeGlobals, id) || teyf.external(id);

function sharedRuntimeGlobal(id: string): string {
   if (teyf.external(id)) return teyf.globals(id);
   const global = sharedRuntimeGlobals[id];
   if (!global) throw new Error(`No shared runtime global for ${id}`);
   return global;
}

const PUBLIC_ASSET_MIME_TYPES: Record<string, string> = {
   avif: 'image/avif',
   gif: 'image/gif',
   jpeg: 'image/jpeg',
   jpg: 'image/jpeg',
   png: 'image/png',
   svg: 'image/svg+xml',
   webp: 'image/webp'
};

function publicAssetDataUrl(assetPath: string): string | null {
   const relativePath = assetPath.replace(/^\.?\//, '');
   const fullPath = [
      join(root, 'public', relativePath),
      join(
         root,
         'node_modules',
         '@teyf',
         'design-system',
         'assets',
         relativePath
      ),
      join(
         root,
         'node_modules',
         '@teyf',
         'design-system',
         'components',
         relativePath
      )
   ].find(existsSync);
   if (!fullPath) return null;

   const extension = fullPath.slice(fullPath.lastIndexOf('.') + 1);
   const mimeType =
      PUBLIC_ASSET_MIME_TYPES[extension.toLowerCase()] ??
      'application/octet-stream';
   const content = readFileSync(fullPath);

   return `data:${mimeType};base64,${Buffer.from(content).toString('base64')}`;
}

function inlinePublicAssetReferences(content: string): string {
   // Unit tests see the asset paths as written in the sources.
   if (process.env.VITEST) return content;
   // Compiled templates keep their attribute quotes escaped inside JS strings
   // (src=\\"assets/...\\"), so an optional backslash is part of the quote.
   const withImageSources = content.replace(
      /(\\?)(['"])(\.?\/?(?:assets|banks-logo|cards|icons)\/[^'"\\]+)\1\2/g,
      (match, escape: string, quote: string, assetPath: string) => {
         const dataUrl = publicAssetDataUrl(assetPath);
         return dataUrl
            ? `${escape}${quote}${dataUrl}${escape}${quote}`
            : match;
      }
   );

   return withImageSources.replace(
      /url\(\s*(\\?)(['"]?)(\.?\/?(?:assets|banks-logo|cards|icons)\/[^'"\\)]+)\1\2\s*\)/g,
      (match, escape: string, quote: string, assetPath: string) => {
         const dataUrl = publicAssetDataUrl(assetPath);
         return dataUrl
            ? `url(${escape}${quote}${dataUrl}${escape}${quote})`
            : match;
      }
   );
}

/** Reads a component stylesheet; SCSS is compiled so `styleUrl` can point at .scss files. */
function readStyleSource(fullPath: string): string {
   return /\.s[ac]ss$/.test(fullPath)
      ? sass.compile(fullPath, { style: 'expanded' }).css
      : readFileSync(fullPath, 'utf8');
}

/**
 * Inlines Angular templateUrl and styleUrl/styleUrls at build/dev compile time.
 * This permits separate .html and .css files in Vite without JIT runtime recursion errors.
 */
function angularTemplateInlinePlugin(): Plugin {
   return {
      name: 'angular-template-inline',
      enforce: 'pre',
      transform(code, id) {
         if (!id.endsWith('.ts') || id.includes('node_modules')) return;

         let transformed = code;
         const dir = dirname(id);

         // 1. Inlines templateUrl
         const templateUrlRegex = /templateUrl\s*:\s*['"]\.\/([^'"]+)['"]/g;
         transformed = transformed.replace(
            templateUrlRegex,
            (match: string, templatePath: string) => {
               try {
                  const fullPath = join(dir, templatePath);
                  this.addWatchFile(fullPath);
                  const htmlContent = inlinePublicAssetReferences(
                     readFileSync(fullPath, 'utf8')
                  );
                  const escapedHtml = htmlContent
                     .replace(/\\/g, '\\\\')
                     .replace(/`/g, '\\`')
                     .replace(/\$/g, '\\$');
                  return `template: \`${escapedHtml}\``;
               } catch (err) {
                  console.error(
                     `[angular-template-inline] Error loading templateUrl ${templatePath} in ${id}:`,
                     err
                  );
                  return match;
               }
            }
         );

         // 2. Inlines styleUrl
         const styleUrlRegex = /styleUrl\s*:\s*['"]\.\/([^'"]+)['"]/g;
         transformed = transformed.replace(
            styleUrlRegex,
            (match: string, stylePath: string) => {
               try {
                  const fullPath = join(dir, stylePath);
                  this.addWatchFile(fullPath);
                  const cssContent = inlinePublicAssetReferences(
                     readStyleSource(fullPath)
                  );
                  const escapedCss = cssContent
                     .replace(/\\/g, '\\\\')
                     .replace(/`/g, '\\`')
                     .replace(/\$/g, '\\$');
                  return `styles: [\`${escapedCss}\`]`;
               } catch (err) {
                  console.error(
                     `[angular-template-inline] Error loading styleUrl ${stylePath} in ${id}:`,
                     err
                  );
                  return match;
               }
            }
         );

         // 3. Inlines styleUrls
         const styleUrlsRegex =
            /styleUrls\s*:\s*\[\s*['"]\.\/([^'"]+)['"]\s*\]/g;
         transformed = transformed.replace(
            styleUrlsRegex,
            (match: string, stylePath: string) => {
               try {
                  const fullPath = join(dir, stylePath);
                  this.addWatchFile(fullPath);
                  const cssContent = inlinePublicAssetReferences(
                     readStyleSource(fullPath)
                  );
                  const escapedCss = cssContent
                     .replace(/\\/g, '\\\\')
                     .replace(/`/g, '\\`')
                     .replace(/\$/g, '\\$');
                  return `styles: [\`${escapedCss}\`]`;
               } catch (err) {
                  console.error(
                     `[angular-template-inline] Error loading styleUrls ${stylePath} in ${id}:`,
                     err
                  );
                  return match;
               }
            }
         );

         transformed = inlinePublicAssetReferences(transformed);

         if (transformed !== code) {
            return {
               code: transformed,
               map: null
            };
         }
      }
   };
}

function injectCssIntoJsPlugin(): Plugin {
   return {
      name: 'inject-css-into-js',
      writeBundle() {
         const cssDir = join(root, 'dist', 'assets');
         if (!existsSync(cssDir)) return;

         const cssFiles = readdirSync(cssDir).filter(file =>
            file.endsWith('.css')
         );
         if (!cssFiles.length) return;

         const css = cssFiles
            .map(file =>
               inlinePublicAssetReferences(
                  readFileSync(join(cssDir, file), 'utf8')
               )
            )
            .join('\n');
         const entryPath = join(root, 'dist', 'index.js');
         const entry = inlinePublicAssetReferences(
            readFileSync(entryPath, 'utf8')
         );
         const styleLoader = `(function(){var id='metabase-widget-style-${manifest.globalName}';if(typeof document==='undefined'||document.getElementById(id))return;var style=document.createElement('style');style.id=id;style.textContent=${JSON.stringify(css)};document.head.appendChild(style);})();\n`;

         writeFileSync(entryPath, `${styleLoader}${entry}`, 'utf8');

         const mapPath = `${entryPath}.map`;
         if (existsSync(mapPath)) {
            const sourceMap = JSON.parse(readFileSync(mapPath, 'utf8')) as {
               mappings?: string;
            };
            if (typeof sourceMap.mappings === 'string') {
               // styleLoader occupies exactly one generated line.
               sourceMap.mappings = `;${sourceMap.mappings}`;
               writeFileSync(mapPath, JSON.stringify(sourceMap), 'utf8');
            }
         }

         for (const file of cssFiles) {
            rmSync(join(cssDir, file), { force: true });
         }

         if (!readdirSync(cssDir).length) {
            rmSync(cssDir, { force: true, recursive: true });
         }
      }
   };
}

function preserveWidgetLibrarySourceMapPlugin(): Plugin {
   return {
      name: 'preserve-widget-library-source-map',
      enforce: 'pre',
      load(id) {
         if (
            process.env.OBSERVABILITY_SOURCEMAPS !== 'true' ||
            !id.endsWith('/dist-lib/widget/fesm2022/widget.mjs')
         ) {
            return;
         }

         const mapPath = `${id}.map`;
         if (!existsSync(mapPath)) return;

         return {
            code: readFileSync(id, 'utf8').replace(
               /\n?\/\/# sourceMappingURL=.*$/gm,
               ''
            ),
            map: JSON.parse(
               readFileSync(mapPath, 'utf8')
            ) as Rollup.ExistingRawSourceMap
         };
      }
   };
}

function inlineWidgetPublicAssetsPlugin(): Plugin {
   return {
      name: 'inline-widget-public-assets',
      transform(code, id) {
         if (id.includes('node_modules')) return;

         const transformed = inlinePublicAssetReferences(code);
         if (transformed === code) return;

         return {
            code: transformed,
            map: null
         };
      }
   };
}

function widgetAngularPlugins(test: boolean): Plugin[] {
   const plugins = angular({
      // Specs are their own program so the compiler sees their decorators.
      tsconfig: test ? 'tsconfig.spec.json' : 'tsconfig.app.json',
      jit: false
   });

   // The optimizer preserves and chains vendor maps when build.sourcemap is set.
   return plugins;
}

export default defineConfig(({ command, mode }) => ({
   root,
   publicDir: command === 'build' ? false : 'public',
   plugins: [
      preserveWidgetLibrarySourceMapPlugin(),
      ...widgetAngularPlugins(mode === 'test'),
      angularTemplateInlinePlugin(),
      inlineWidgetPublicAssetsPlugin(),
      injectCssIntoJsPlugin()
   ],
   // Production widget bundles must report ngDevMode/isDevMode() as false;
   // Angular otherwise defaults it to true at runtime unless a build tool
   // defines it explicitly. AOT compilation (jit: false above) never needs
   // ngJitMode.
   define: {
      ngDevMode: command === 'build' ? 'false' : 'true',
      ngJitMode: 'false',
      ngI18nClosureMode: 'false',
      ngServerMode: 'false'
   },
   css: {
      // `src/styles.scss` scopes all Teyf utilities to the widget element;
      // production keeps only the ones written in widget sources.
      postcss: {
         plugins:
            command === 'build'
               ? [
                    teyfUtilities({
                       content: [
                          join(root, 'projects/widget/src'),
                          join(root, 'src')
                       ]
                    })
                 ]
               : []
      },
      preprocessorOptions: {
         scss: {
            // The widget root is its own custom element; styles.scss scopes every
            // global rule to it so it cannot affect the portal page.
            additionalData: `$mbw-widget-tag: ${manifest.elementTag};\n`
         }
      }
   },
   // Local-dev-only convenience (see proxy.conf.json) so relative /api calls
   // — the same contract hosted production widgets use — resolve during
   // `vite dev`/preview instead of 404ing against the Vite origin. Production
   // browser calls always go through Control directly; this proxy never
   // ships in the built widget artifact.
   server: { proxy: proxyConfig },
   resolve: {
      alias: {
         '@widget-template/library': fileURLToPath(
            new URL(
               command === 'build'
                  ? 'dist-lib/widget/fesm2022/widget.mjs'
                  : 'projects/widget/src/public-api.ts',
               import.meta.url
            )
         ),
         '@widget-template/manifest': fileURLToPath(
            new URL('widget.manifest.json', import.meta.url)
         )
      }
   },
   build: {
      emptyOutDir: true,
      // CI enables hidden maps for Elastic upload, then removes them before
      // publishing the widget artifact.
      sourcemap:
         process.env.OBSERVABILITY_SOURCEMAPS === 'true' ? 'hidden' : false,
      // The Analog plugin sets `esbuild: false`, which also drops Vite's
      // esbuild minifier, so `minify: 'esbuild'` would ship unminified code.
      // Terser runs as its own plugin and is not affected.
      minify: 'terser',
      terserOptions: {
         ecma: 2020,
         compress: { passes: 3 },
         format: { comments: false }
      },
      assetsInlineLimit: 1024 * 1024,
      assetsDir: 'assets',
      lib: {
         entry: fileURLToPath(new URL('src/vite-main.ts', import.meta.url)),
         name: manifest.globalName,
         formats: ['iife'],
         fileName: () => 'index.js'
      },
      rollupOptions: {
         external: command === 'build' ? isSharedRuntimeDependency : undefined,
         onwarn(warning, warn) {
            // AOT compilation turns Angular decorators into static
            // definitions, so their imports from the shared runtime are
            // intentionally unused.
            if (
               warning.code === 'UNUSED_EXTERNAL_IMPORT' &&
               warning.exporter !== undefined &&
               isSharedRuntimeDependency(warning.exporter)
            ) {
               return;
            }
            warn(warning);
         },
         treeshake: {
            // These globals are namespaces the host already initialized.
            // Reading an unused namespace has no side effect. Teyf imports
            // still retain their registration/loading behavior.
            moduleSideEffects: (id, external) =>
               !(external && Object.hasOwn(sharedRuntimeGlobals, id))
         },
         output: {
            // Each release owns its global namespace; publish the factory's
            // result once in the footer instead of merging an empty export object.
            extend: false,
            globals: sharedRuntimeGlobal,
            // Delay the entire factory so its compiled Angular definitions see
            // real adapter classes. Rollup accounts for banner/footer in maps.
            banner: chunk => teyf.banner(chunk),
            footer: teyf.footer,
            assetFileNames: 'assets/[name][extname]'
         }
      }
   },
   test: {
      server: { deps: { inline: [/@teyf\//] } },
      environment: 'jsdom',
      globals: false,
      include: ['src/**/*.spec.ts', 'projects/**/*.spec.ts'],
      // src/test-setup.ts belongs to the kit; a widget adds its own global
      // test setup (browser API stubs, ...) in src/widget-test-setup.ts.
      setupFiles: [
         'src/test-setup.ts',
         ...(existsSync(join(root, 'src/widget-test-setup.ts'))
            ? ['src/widget-test-setup.ts']
            : [])
      ]
   }
}));
