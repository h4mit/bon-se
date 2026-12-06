#!/usr/bin/env node
// Serves a production browser build the way nginx.conf does, so Playwright and
// Lighthouse measure what users receive: precompressed or compressed assets,
// immutable hashed bundles, no-cache entry/config files, SPA fallback, and
// /api proxied to Control.
//
//   node tools/e2e/serve-production.mjs --root dist/apps/portal-shell/browser \
//      --port 4320 --api http://127.0.0.1:4301
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { constants, createBrotliCompress, createGzip } from 'node:zlib';

const { values } = parseArgs({
   options: {
      root: { type: 'string' },
      port: { type: 'string', default: '4320' },
      host: { type: 'string', default: '127.0.0.1' },
      api: { type: 'string', default: 'http://127.0.0.1:4301' }
   }
});

if (!values.root) {
   console.error('--root is required');
   process.exit(1);
}

const root = resolve(values.root);
const api = new URL(values.api);
const indexFile = join(root, 'index.html');
if (!existsSync(indexFile)) {
   console.error(`No production build at ${root}; build it first.`);
   process.exit(1);
}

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
const NO_CACHE = new Set([
   '/index.html',
   '/ngsw.json',
   '/ngsw-worker.js',
   '/sw.js',
   '/manifest.webmanifest'
]);

function cacheControl(pathname) {
   if (pathname.startsWith('/config/')) return 'no-store';
   if (NO_CACHE.has(pathname)) return 'no-cache, must-revalidate';
   // Angular emits content-hashed file names; widget-runtime files are versioned.
   return 'public, max-age=31536000, immutable';
}

function resolveFile(pathname) {
   const file = normalize(join(root, decodeURIComponent(pathname)));
   if (file !== root && !file.startsWith(root + sep)) return null;
   if (existsSync(file) && statSync(file).isFile()) return file;
   return null;
}

function sendFile(req, res, file, pathname) {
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
         createReadStream(file).pipe(createGzip({ level: 6 })).pipe(res);
         return;
      }
   }
   res.writeHead(200, { ...headers, 'Content-Length': size });
   createReadStream(file).pipe(res);
}

function proxy(req, res) {
   const upstream = httpRequest(
      {
         hostname: api.hostname,
         port: api.port,
         method: req.method,
         path: req.url,
         headers: {
            ...req.headers,
            host: api.host,
            'x-forwarded-host': req.headers.host ?? '',
            'x-forwarded-proto': 'http'
         }
      },
      response => {
         res.writeHead(response.statusCode ?? 502, response.headers);
         response.pipe(res);
      }
   );
   upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
   });
   req.pipe(upstream);
}

const server = createServer((req, res) => {
   const { pathname } = new URL(req.url ?? '/', 'http://localhost');
   if (pathname.startsWith('/api/')) return proxy(req, res);
   if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
      return;
   }
   if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end();
      return;
   }
   const file = resolveFile(pathname);
   if (file) return sendFile(req, res, file, pathname);
   // Missing assets are real 404s; navigations fall back to the SPA shell.
   if (extname(pathname)) {
      res.writeHead(404);
      res.end();
      return;
   }
   sendFile(req, res, indexFile, '/index.html');
});

server.listen(Number(values.port), values.host, () => {
   console.log(
      `Serving ${root} at http://${values.host}:${values.port} (api -> ${api.origin})`
   );
});
