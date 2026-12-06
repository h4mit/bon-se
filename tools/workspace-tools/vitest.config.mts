import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
   root: import.meta.dirname,
   cacheDir: '../../node_modules/.vite/tools/workspace-tools',
   // Vite resolves the workspace tsconfig `paths` natively.
   resolve: { tsconfigPaths: true },
   test: {
      name: 'workspace-tools',
      watch: false,
      globals: true,
      environment: 'node',
      include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
      reporters: ['default'],
      coverage: {
         reportsDirectory: '../../coverage/tools/workspace-tools',
         provider: 'v8' as const
      }
   }
}));
