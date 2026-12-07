#!/usr/bin/env node
// Serves a production browser build the way nginx.conf does, so Playwright and
// Lighthouse measure what users receive: precompressed or compressed assets,
// immutable hashed bundles, no-cache entry/config files, SPA fallback, and
// /api proxied to Control.
//
//   node tools/e2e/serve-production.mjs --root dist/apps/portal-shell/browser \
//      --port 4320 --api http://127.0.0.1:4301
import { existsSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { sendFile } from './production-static.mjs';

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

function resolveFile(pathname) {
   const file = normalize(join(root, decodeURIComponent(pathname)));
   if (file !== root && !file.startsWith(root + sep)) return null;
   if (existsSync(file) && statSync(file).isFile()) return file;
   return null;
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
      res.writeHead(404, { 'Cache-Control': 'no-store' });
      res.end();
      return;
   }
   sendFile(req, res, indexFile, '/index.html');
});

server.listen(Number(values.port), values.host, () => {
   console.log(
      `Serving ${root} at http://${values.host}:${server.address().port} (api -> ${api.origin})`
   );
});
