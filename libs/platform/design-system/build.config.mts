import { defineConfig } from 'vite';
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const resolve = (relative: string) =>
   fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
   publicDir: false,
   plugins: [
      {
         name: 'bon3-package-manifest',
         async writeBundle() {
            await copyFile(
               resolve('package.json'),
               resolve('../../../dist/design-system/package.json')
            );
         }
      }
   ],
   build: {
      outDir: resolve('../../../dist/design-system'),
      emptyOutDir: true,
      lib: {
         entry: resolve('src/browser.ts'),
         formats: ['es'],
         fileName: () => 'bon3-design-system.js',
         cssFileName: 'theme'
      }
   }
});
