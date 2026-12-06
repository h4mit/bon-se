import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import { RUNTIME_ID, RUNTIME_VERSION } from './runtime-version.mts';

const outputDirectory = fileURLToPath(
   new URL('../../dist/widget-runtime', import.meta.url)
);

// Shared widget runtime: an ES module with Angular, RxJS, Angular forms and
// Teyf's theme. Every Teyf component is a separate content-hashed chunk that is
// downloaded only when a widget that renders it is loaded.
export default defineConfig({
   // The shared runtime is a production artifact loaded before Angular's app
   // bundle, so it must not depend on globals normally emitted by Angular CLI.
   define: {
      ngDevMode: 'false',
      ngJitMode: 'false',
      'process.env.NODE_ENV': JSON.stringify('production')
   },
   // Lit exports a `development` build (dev-mode and multiple-version warnings)
   // that Vite picks whenever the build environment is not production. The
   // runtime always ships the production build, wherever it is built.
   resolve: {
      conditions: ['module', 'browser', 'production']
   },
   plugins: [
      angular({
         tsconfig: 'apps/portal-shell/tsconfig.app.json',
         jit: false
      }),
      {
         name: 'runtime-module-format',
         generateBundle() {
            // Node tools must read these browser ES modules as ESM too.
            this.emitFile({
               type: 'asset',
               fileName: 'package.json',
               source: JSON.stringify({ type: 'module' })
            });
         }
      }
   ],
   build: {
      outDir: outputDirectory,
      emptyOutDir: true,
      sourcemap: false,
      minify: 'esbuild',
      // An application build (not library mode): library mode keeps whitespace in
      // ES output for downstream bundlers, but browsers load this file directly.
      modulePreload: false,
      rolldownOptions: {
         input: fileURLToPath(new URL('src/main.ts', import.meta.url)),
         preserveEntrySignatures: 'strict',
         output: {
            format: 'es',
            entryFileNames: `${RUNTIME_ID}-${RUNTIME_VERSION}.js`,
            chunkFileNames: 'chunks/[name]-[hash].js',
            // Hex hashes match nginx's immutable-cache rule (`-[a-z0-9]{8,}`).
            hashCharacters: 'hex'
         }
      }
   }
});
