import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import { RUNTIME_ID, RUNTIME_VERSION } from './runtime-version.mts';

const outputDirectory = fileURLToPath(
   new URL('../../dist/widget-runtime', import.meta.url)
);

// Angular and RxJS are shared. Design-system elements load when requested.
export default defineConfig({
   // The shared runtime is a production artifact loaded before Angular's app
   // bundle, so it must not depend on globals normally emitted by Angular CLI.
   define: {
      ngDevMode: 'false',
      ngJitMode: 'false',
      'process.env.NODE_ENV': JSON.stringify('production')
   },
   resolve: {
      alias: [{
         find: /^@bon3\/design-system\/(.+)$/,
         replacement: fileURLToPath(new URL('../../libs/platform/design-system/src/', import.meta.url)) + '$1.ts'
      }],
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
