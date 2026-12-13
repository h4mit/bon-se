import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
   RUNTIME_ID,
   RUNTIME_VERSION
} from '../../tools/widget-runtime/runtime-version.mts';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const previewDir = join(root, 'dist/widget-preview');
export const previewRuntimeFile = RUNTIME_ID + '-' + RUNTIME_VERSION + '.js';
export const previewRuntimeDir = join(previewDir, 'runtime-' + RUNTIME_VERSION);
let pending;

async function buildRuntime() {
   await mkdir(previewDir, { recursive: true });
   const stage = await mkdtemp(join(previewDir, '.runtime-'));
   try {
      const { build } = await import('vite');
      await build({
         root,
         configFile: join(root, 'tools/widget-runtime/vite.config.mts'),
         configLoader: 'native',
         build: { outDir: stage },
         publicDir: false,
         logLevel: 'warn'
      });
      try {
         await rename(stage, previewRuntimeDir);
      } catch (error) {
         if (
            !['EEXIST', 'ENOTEMPTY'].includes(error.code) ||
            !existsSync(join(previewRuntimeDir, previewRuntimeFile))
         )
            throw error;
      }
   } finally {
      await rm(stage, { recursive: true, force: true });
   }
}

export async function ensurePreviewRuntime() {
   if (!existsSync(join(previewRuntimeDir, previewRuntimeFile))) {
      pending ??= buildRuntime().finally(() => {
         pending = undefined;
      });
      await pending;
   }
   return previewRuntimeDir;
}
