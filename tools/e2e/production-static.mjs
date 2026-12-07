import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname } from 'node:path';
import { constants, createBrotliCompress, createGzip } from 'node:zlib';

const TYPES = {
   '.css': 'text/css; charset=utf-8',
   '.html': 'text/html; charset=utf-8',
   '.ico': 'image/x-icon',
   '.js': 'text/javascript; charset=utf-8',
   '.json': 'application/json; charset=utf-8',
   '.map': 'application/json; charset=utf-8',
   '.mjs': 'text/javascript; charset=utf-8',
   '.png': 'image/png',
   '.svg': 'image/svg+xml',
   '.ttf': 'font/ttf',
   '.wasm': 'application/wasm',
   '.webmanifest': 'application/manifest+json',
   '.webp': 'image/webp',
   '.woff': 'font/woff',
   '.woff2': 'font/woff2'
};
const COMPRESSIBLE = new Set([
   '.css',
   '.html',
   '.js',
   '.json',
   '.mjs',
   '.svg',
   '.wasm',
   '.webmanifest'
]);
const HASHED_ASSET =
   /-(?:[A-Za-z0-9_-]{8}|[a-f0-9]{16,64})\.(?:js|mjs|css|woff2?|png|jpe?g|gif|svg|webp|ico)$/i;

function cacheControl(pathname) {
   if (pathname.startsWith('/config/')) return 'no-store';
   if (
      !pathname.startsWith('/widget-runtime/') &&
      HASHED_ASSET.test(pathname)
   ) {
      return 'public, max-age=31536000, immutable';
   }
   return 'no-cache, must-revalidate';
}

export function sendFile(req, res, file, pathname) {
   const extension = extname(file);
   const headers = {
      'Content-Type': TYPES[extension] ?? 'application/octet-stream',
      'Cache-Control': cacheControl(pathname),
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Accept-Encoding'
   };
   const accepted = String(req.headers['accept-encoding'] ?? '');
   const size = statSync(file).size;

   if (COMPRESSIBLE.has(extension) && size >= 1024) {
      if (accepted.includes('gzip') && existsSync(`${file}.gz`)) {
         res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip' });
         createReadStream(`${file}.gz`).pipe(res);
         return;
      }
      if (accepted.includes('br')) {
         res.writeHead(200, { ...headers, 'Content-Encoding': 'br' });
         createReadStream(file)
            .pipe(
               createBrotliCompress({
                  params: { [constants.BROTLI_PARAM_QUALITY]: 5 }
               })
            )
            .pipe(res);
         return;
      }
      if (accepted.includes('gzip')) {
         res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip' });
         createReadStream(file)
            .pipe(createGzip({ level: 6 }))
            .pipe(res);
         return;
      }
   }
   res.writeHead(200, { ...headers, 'Content-Length': size });
   createReadStream(file).pipe(res);
}
