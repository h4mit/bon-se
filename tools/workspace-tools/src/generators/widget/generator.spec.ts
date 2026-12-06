import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Tree, workspaceRoot } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { widgetGenerator } from './generator';

const FEATURE_ROOT = 'libs/platform/features/dashboard';
const WIDGET_DIR = `${FEATURE_ROOT}/src/lib/widgets/account-balance`;
const EXPORT_LINE =
   "export * from './lib/widgets/account-balance/account-balance.widget'";

describe('widget generator', () => {
   let tree: Tree;

   beforeEach(() => {
      tree = createTreeWithEmptyWorkspace();
      // The workspace formats with Prettier, not the oxfmt default of an empty
      // Nx workspace; mirror it so formatFiles behaves as it does for real.
      tree.delete('.oxfmtrc.json');
      tree.write(
         '.prettierrc',
         readFileSync(join(workspaceRoot, '.prettierrc'), 'utf-8')
      );
      tree.write(`${FEATURE_ROOT}/src/index.ts`, "export * from './lib/x';\n");
   });

   it('creates the widget files and exports the widget', async () => {
      await widgetGenerator(tree, {
         name: 'account-balance',
         feature: 'dashboard'
      });

      for (const extension of ['ts', 'html', 'scss', 'spec.ts']) {
         expect(
            tree.exists(`${WIDGET_DIR}/account-balance.widget.${extension}`)
         ).toBe(true);
      }
      expect(
         tree.read(`${WIDGET_DIR}/account-balance.widget.ts`, 'utf-8')
      ).toContain('AccountBalanceWidget');
      expect(tree.read(`${FEATURE_ROOT}/src/index.ts`, 'utf-8')).toContain(
         EXPORT_LINE
      );
   });

   it('leaves the feature index untouched with skipExport', async () => {
      await widgetGenerator(tree, {
         name: 'account-balance',
         feature: 'dashboard',
         skipExport: true
      });

      expect(tree.read(`${FEATURE_ROOT}/src/index.ts`, 'utf-8')).not.toContain(
         EXPORT_LINE
      );
   });

   it('rejects an unknown feature library', async () => {
      await expect(
         widgetGenerator(tree, { name: 'account-balance', feature: 'unknown' })
      ).rejects.toThrow('Feature library "unknown" not found');
   });

   it('refuses to overwrite an existing widget', async () => {
      await widgetGenerator(tree, {
         name: 'account-balance',
         feature: 'dashboard'
      });

      await expect(
         widgetGenerator(tree, { name: 'account-balance', feature: 'dashboard' })
      ).rejects.toThrow('already exists');
   });
});
