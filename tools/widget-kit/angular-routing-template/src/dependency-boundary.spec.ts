import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkDependencies } from '../scripts/check-dependencies.mjs';

const read = (path: string) =>
   readFileSync(new URL(path, import.meta.url), 'utf8');

function lockfileProblems(lockfile: string) {
   return checkDependencies({
      files: ['pnpm-lock.yaml'],
      packageJson: {},
      kitPackageJson: {},
      lockfile,
      kitLockfile: lockfile,
      manifest: {},
      kitManifest: {},
      gitignore: 'node_modules\n',
      kitGitignore: 'node_modules\n',
      ignoredTracked: [],
      crlfFiles: []
   });
}

describe('lockfile registry policy', () => {
   it('accepts the committed registry resolutions', () => {
      expect(lockfileProblems(read('../pnpm-lock.yaml'))).toEqual([]);
   });

   it.each([
      '    resolution: {integrity: sha512-test, tarball: https://cache.example.org/packages/sample/-/sample-1.0.0.tgz}',
      '    resolution:\n      integrity: sha512-test\n      tarball: "https://cache.example.org/packages/sample/-/sample-1.0.0.tgz"'
   ])('rejects a hosted tarball before installation: %s', resolution => {
      const problems = lockfileProblems(
         `packages:\n\n  'sample@1.0.0':\n${resolution}\n`
      );
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('registry-specific tarballs');
      expect(problems[0]).toContain('preserve integrity');
   });

   it.each([
      'https://artifacts.example.org/releases/other-package-1.0.0.tgz',
      'https://registry.npmjs.org/other-package/-/other-package-1.0.0.tgz'
   ])('leaves other tarball URLs to pnpm verification: %s', tarball => {
      expect(
         lockfileProblems(
            `packages:\n\n  other-package@1.0.0:\n    resolution: {integrity: sha512-test, tarball: ${tarball}}\n`
         )
      ).toEqual([]);
   });
});

describe('production dependency boundary', () => {
   it('loads design elements from the shared runtime', () => {
      const main = read('./main.ts');
      expect(main).toContain('ensureComponents(elements)');
      expect(main).toContain("'bon3-button'");
      expect(main).toContain("'bon3-alert'");
      const packages = JSON.parse(read('../package.json'));
      expect(packages.dependencies.lit).toBeUndefined();
   });

   it('uses the Angular linker in AOT mode', () => {
      const viteConfig = read('../vite.config.ts');

      expect(viteConfig).toMatch(/angular\(\{[\s\S]*?jit:\s*false/);
      expect(viteConfig).toContain('isSharedRuntimeDependency');
      expect(viteConfig).toContain('Bon3WidgetRuntime.modules.angularCore');
      expect(viteConfig).toContain('Bon3WidgetRuntime.modules.angularForms');
   });

   it('extracts translations without bundling runtime-only dependencies', () => {
      const angularConfig = JSON.parse(read('../angular.json')) as {
         projects: {
            'widget-artifact': {
               architect: {
                  build: { options: { browser: string } };
                  'extract-i18n': { options: { buildTarget: string } };
               };
            };
         };
      };
      const artifact = angularConfig.projects['widget-artifact'].architect;

      expect(artifact.build.options.browser).toBe(
         'projects/widget/src/public-api.ts'
      );
      expect(artifact['extract-i18n'].options.buildTarget).toBe(
         'widget-artifact:build'
      );
   });

   it('declares the exact production runtime contract', () => {
      const manifest = JSON.parse(read('../widget.manifest.json')) as {
         runtime?: { id?: string; version?: string };
      };
      expect(manifest.runtime).toEqual({
         id: 'bon3-angular',
         version: '3.0.0'
      });
   });
});
