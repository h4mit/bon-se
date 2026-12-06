/*
 * Service worker entry. The Angular service worker (ngsw) answers every
 * fetch, also API calls it never caches: each one then crosses the worker and
 * is listed twice in DevTools. Registered before ngsw's own listener, this one
 * stops /api requests from reaching it (same origin in production, the
 * control API port in local and native builds), so the browser sends them
 * directly, widget requests included. Everything else is ngsw's.
 */
self.addEventListener('fetch', event => {
   if (new URL(event.request.url).pathname.startsWith('/api/')) {
      event.stopImmediatePropagation();
   }
});

importScripts('./ngsw-worker.js');
