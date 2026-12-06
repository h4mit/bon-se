import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const assetPath = join('tools', 'mobile', 'assets', 'bon3');
const platforms = process.argv.slice(2);
const brandBackground = '#201a38';
const result = spawnSync(
   'pnpm',
   [
      'exec',
      'capacitor-assets',
      'generate',
      ...platforms,
      '--assetPath',
      assetPath,
      '--iconBackgroundColor',
      brandBackground,
      '--splashBackgroundColor',
      brandBackground,
      '--splashBackgroundColorDark',
      brandBackground,
      '--logoSplashScale',
      '0.26'
   ],
   { stdio: 'inherit', shell: process.platform === 'win32' }
);
if (result.status !== 0) {
   throw new Error('Bon3 native asset generation failed.', {
      cause: result.error
   });
}
