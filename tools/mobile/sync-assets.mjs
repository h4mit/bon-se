import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const assetPath = join('tmp', 'native-brand-assets');
const platforms = process.argv.slice(2);
const generateIos = !platforms.length || platforms.includes('--ios');
const lightBackground = '#FFFFFF';
const darkBackground = '#031940';
// Native platforms select appearance-specific resources themselves.
const symbol = readFileSync('logos/Bon3-Symbol.svg', 'utf8')
   .replace(/\s*<style>[\s\S]*?<\/style>/, '')
   .trimEnd();
const darkSymbol = symbol
   .replaceAll('fill="#031940"', 'fill="#FFFFFF"')
   .replaceAll('fill="#075CEF"', 'fill="#70A7FF"');

if (generateIos) {
   const images = 'ios/App/App/Assets.xcassets/Bon3Symbol.imageset';
   mkdirSync(images, { recursive: true });
   writeFileSync(join(images, 'symbol.svg'), `${symbol}\n`);
   writeFileSync(join(images, 'symbol-dark.svg'), `${darkSymbol}\n`);
}

mkdirSync(assetPath, { recursive: true });
for (const [name, artwork, background] of [
   ['logo.svg', symbol, lightBackground],
   ['logo-dark.svg', darkSymbol, darkBackground]
]) {
   // Keep the entire mark inside the platform launcher masks.
   const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<rect width="1024" height="1024" fill="${background}"/>
<svg x="140" y="140" width="744" height="744">${artwork}</svg>
</svg>`;
   writeFileSync(join(assetPath, name), icon);
}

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
      lightBackground,
      '--splashBackgroundColor',
      lightBackground,
      '--splashBackgroundColorDark',
      darkBackground,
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

if (generateIos) {
   const catalog = 'ios/App/App/Assets.xcassets';
   const icons = join(catalog, 'AppIcon.appiconset');
   const darkIcon = 'AppIcon-dark.png';
   // Capacitor Assets 3 generates only the default app icon. Use its pinned
   // rasterizer so both appearances come from the same artwork and renderer.
   const require = createRequire(import.meta.url);
   const sharp = createRequire(require.resolve('@capacitor/assets'))('sharp');
   await sharp(join(assetPath, 'logo-dark.svg'))
      .removeAlpha()
      .png()
      .toFile(join(icons, darkIcon));

   const iconManifest = join(icons, 'Contents.json');
   const iconSet = JSON.parse(readFileSync(iconManifest, 'utf8'));
   iconSet.images.push({
      ...iconSet.images[0],
      filename: darkIcon,
      appearances: [{ appearance: 'luminosity', value: 'dark' }]
   });
   writeFileSync(iconManifest, `${JSON.stringify(iconSet, null, 3)}\n`);
}
