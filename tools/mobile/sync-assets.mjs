import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const portal = process.env.APP_PORTAL || 'metabank';
const assetPath = join('tools', 'mobile', 'assets', portal);
const platforms = process.argv.slice(2);

if (existsSync(assetPath)) {
   const args = [
      'exec',
      'capacitor-assets',
      'generate',
      ...platforms,
      '--assetPath',
      assetPath
   ];
   if (portal === 'metabank') {
      const brandBackground = '#201a38';
      args.push(
         '--iconBackgroundColor',
         brandBackground,
         '--splashBackgroundColor',
         brandBackground,
         '--splashBackgroundColorDark',
         brandBackground,
         '--logoSplashScale',
         '0.26'
      );
   }
   const result = spawnSync('pnpm', args, {
      stdio: 'inherit',
      shell: process.platform === 'win32'
   });
   if (result.status !== 0) {
      throw new Error(`Native asset generation failed for ${portal}`, {
         cause: result.error
      });
   }
} else {
   console.log(`No native assets for ${portal} at ${assetPath}.`);
}
