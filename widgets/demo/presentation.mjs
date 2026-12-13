import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { shellDir } from './files.mjs';
import { portals } from './portals.mjs';

const sha1 = content => createHash('sha1').update(content).digest('hex');
const cssSource = file => readFile(new URL(file, import.meta.url), 'utf8');

function palette(portal) {
   if (portal.id === 'bon3-bank') return '';
   const c = portal.colors;
   const values = {
      '--bank-primary': c.primary,
      '--bank-accent': c.accent,
      '--bank-bg': c.bg,
      '--bank-paper': c.surface,
      '--bank-ink': c.ink,
      '--bank-muted': c.muted,
      '--bank-line': c.line
   };
   const rules = Object.entries(values)
      .map(([key, value]) => key + ':' + value)
      .join(';');
   return 'html[data-bank-demo="' + portal.id + '"] body{' + rules + '}';
}

export async function buildPresentation(dest) {
   const source = await readFile(join(shellDir, 'index.html'), 'utf8');
   const css = [
      await cssSource('./appearance.css'),
      await cssSource('./portal-brands.css'),
      ...portals.map(palette)
   ].join('\n');
   await writeFile(join(dest, 'bank-appearance.css'), css);
   const template = await readFile(join(shellDir, 'ngsw.json'), 'utf8');
   const app = JSON.parse(
      await readFile(join(shellDir, 'manifest.webmanifest'), 'utf8')
   );
   for (const portal of portals) {
      const directory = join(dest, portal.id);
      await mkdir(directory, { recursive: true });
      const html = source
         .replace('<html ', '<html data-bank-demo="' + portal.id + '" ')
         .replace(
            /<title>[^<]*<\/title>/,
            '<title>' + portal.names.fa + '</title>'
         )
         .replace(
            /(<meta name="theme-color" content=")[^"]+/,
            '$1' + portal.colors.bg
         )
         .replace(
            '</head>',
            '<link rel="stylesheet" href="/bank-appearance.css"></head>'
         );
      const start = '/' + portal.id + '/fa/dashboard';
      const webmanifest = JSON.stringify({
         ...app,
         id: '/' + portal.id + '/',
         name: portal.names.fa,
         short_name: portal.names.fa,
         description: portal.slogans.fa,
         theme_color: portal.colors.bg,
         background_color: portal.colors.bg,
         start_url: start,
         shortcuts: [{ name: 'داشبورد', url: start }]
      });
      const manifest = JSON.parse(template);
      for (const [url, content] of Object.entries({
         '/index.html': html,
         '/bank-appearance.css': css,
         '/manifest.webmanifest': webmanifest
      })) {
         manifest.hashTable[url] = sha1(content);
      }
      const group = manifest.assetGroups.find(item =>
         item.urls.includes('/index.html')
      );
      group?.urls.push('/bank-appearance.css');
      await writeFile(join(directory, 'index.html'), html);
      await writeFile(join(directory, 'manifest.webmanifest'), webmanifest);
      await writeFile(join(directory, 'ngsw.json'), JSON.stringify(manifest));
   }
}
