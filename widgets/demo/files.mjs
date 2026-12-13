import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';

export const shellDir = fileURLToPath(
   new URL('../../dist/bon3-bank/shell/browser/', import.meta.url)
);
export const widgetDir = fileURLToPath(
   new URL('../../dist/bon3-bank/', import.meta.url)
);
const icons = fileURLToPath(new URL('./icons/', import.meta.url));
const logos = fileURLToPath(new URL('../../logos/', import.meta.url));
const mime = {
   '.html': 'text/html; charset=utf-8',
   '.js': 'text/javascript; charset=utf-8',
   '.css': 'text/css',
   '.svg': 'image/svg+xml',
   '.json': 'application/json',
   '.webmanifest': 'application/manifest+json',
   '.woff2': 'font/woff2',
   '.woff': 'font/woff',
   '.png': 'image/png',
   '.webp': 'image/webp',
   '.ico': 'image/x-icon'
};

export async function serveFile(req, res, path, releases, portal) {
   let dir = shellDir;
   let name = path.slice(1);
   if (path.startsWith('/bank-widgets/')) {
      if (!Object.values(releases).some(widget => widget.buildUrl === path))
         return false;
      dir = widgetDir;
      name = path.slice('/bank-widgets/'.length);
   } else if (
      ['/ngsw.json', '/index.html', '/manifest.webmanifest'].includes(path)
   ) {
      dir = resolve(widgetDir, portal.id);
   } else if (path === '/bank-appearance.css') {
      dir = widgetDir;
   } else if (path.startsWith('/bank-icons/')) {
      dir = icons;
      name = path.slice('/bank-icons/'.length);
   } else if (path.startsWith('/logos/')) {
      dir = logos;
      name = path.slice('/logos/'.length);
   } else if (
      path.startsWith('/' + portal.id + '/') &&
      /^\/(fa|en)(?:\/[\w/-]*)?$/.test(path.slice(portal.id.length + 1))
   ) {
      dir = resolve(widgetDir, portal.id);
      name = 'index.html';
   }
   if (
      !/^[a-zA-Z0-9._/-]+$/.test(name) ||
      name.split('/').some(s => s.startsWith('.'))
   )
      return false;
   const file = resolve(dir, name);
   if (!file.startsWith(resolve(dir) + sep) || !mime[extname(file)])
      return false;
   let info;
   try {
      info = await stat(file);
   } catch (err) {
      if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return false;
      throw err;
   }
   if (!info.isFile()) return false;
   res.writeHead(200, {
      'content-type': mime[extname(file)],
      'cache-control': 'no-cache',
      'content-length': info.size
   });
   if (req.method === 'HEAD') res.end();
   else await pipeline(createReadStream(file), res);
   return true;
}
