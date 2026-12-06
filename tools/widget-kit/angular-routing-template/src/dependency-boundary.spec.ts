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
      '    resolution: {integrity: sha512-test, tarball: https://repo.fam724.ir/repository/npm-hosted/@teyf/angular/-/angular-1.5.5.tgz}',
      '    resolution:\n      integrity: sha512-test\n      tarball: "https://repo.fam724.ir/repository/npm-hosted/@teyf/design-system/-/design-system-1.5.5.tgz"'
   ])('rejects a hosted tarball before installation: %s', resolution => {
      const problems = lockfileProblems(
         `packages:\n\n  '@teyf/angular@1.5.5':\n${resolution}\n`
      );
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('npm-hosted tarballs');
      expect(problems[0]).toContain('preserve integrity');
   });

   it.each([
      'https://repo.fam724.ir/repository/npm-group/@teyf/angular/-/angular-1.5.5.tgz',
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
   it('lets Teyf own Shoelace, styles, fonts, icons, and components', () => {
      const main = read('./main.ts');
      const packageJson = JSON.parse(read('../package.json')) as {
         dependencies: Record<string, string>;
      };

      // The host page owns Teyf's theme; bootstrap loads it only for the
      // standalone dev preview.
      expect(main).not.toMatch(/from '@teyf\/design-system'/);
      expect(main).not.toContain('jalali-date');
      expect(main).toMatch(
         /if \(import\.meta\.env\.DEV\) \{[\s\S]*@teyf\/design-system\/styles\/theme\.css/
      );
      expect(main).not.toContain('@shoelace-style/shoelace');
      expect(main).not.toContain('@angular/compiler');
      // Each widget pins its own Teyf version; adapters match the components.
      expect(packageJson.dependencies['@teyf/design-system']).toMatch(
         /^\d+\.\d+\.\d+$/
      );
      expect(packageJson.dependencies['@teyf/angular']).toBe(
         packageJson.dependencies['@teyf/design-system']
      );
      expect(
         packageJson.dependencies['@shoelace-style/shoelace']
      ).toBeUndefined();
   });

   it('uses the Angular linker in AOT mode', () => {
      const viteConfig = read('../vite.config.ts');

      expect(viteConfig).toMatch(/angular\(\{[\s\S]*?jit:\s*false/);
      expect(viteConfig).toContain('isSharedRuntimeDependency');
      expect(viteConfig).toContain('MetaBaseWidgetRuntime.modules.angularCore');
      // Teyf owns adapter externalization; the host supplies namespace paths.
      expect(viteConfig).toContain(
         'MetaBaseWidgetRuntime.modules.angularForms'
      );
      expect(viteConfig).toContain('MetaBaseWidgetRuntime.modules.teyf');
      expect(viteConfig).toContain("from '@teyf/design-system/postcss'");
      expect(viteConfig).toContain("from '@teyf/angular/build'");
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
         id: 'metabase-angular',
         version: '2.0.0'
      });
   });
});
