import { createHash } from 'node:crypto';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { shellDir } from './files.mjs';

export async function buildPresentation(dest) {
   const source = await readFile(join(shellDir, 'index.html'), 'utf8');
   const html = source
      .replace('<html ', '<html data-bank-demo ')
      .replace(
         '</head>',
         '<link rel="stylesheet" href="/bank-appearance.css"></head>'
      );
   await writeFile(join(dest, 'index.html'), html);
   const css = join(dest, 'bank-appearance.css');
   await copyFile(new URL('./appearance.css', import.meta.url), css);
   const manifest = JSON.parse(
      await readFile(join(shellDir, 'ngsw.json'), 'utf8')
   );
   const sha1 = content => createHash('sha1').update(content).digest('hex');
   manifest.hashTable['/index.html'] = sha1(html);
   manifest.hashTable['/bank-appearance.css'] = sha1(await readFile(css));
   const group = manifest.assetGroups.find(item =>
      item.urls.includes('/index.html')
   );
   group?.urls.push('/bank-appearance.css');
   await writeFile(join(dest, 'ngsw.json'), JSON.stringify(manifest));
}
