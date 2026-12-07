import assert from 'node:assert/strict';
import test from 'node:test';
import { runBaseline } from './portal-read-baseline.mjs';
import { percentiles } from './portal-read-baseline-metrics.mjs';

function validResponse(url) {
   const [, , locale, portal, endpoint, page] = new URL(url).pathname.split(
      '/'
   );
   const data =
      endpoint === 'menus'
         ? []
         : endpoint === 'pages'
           ? { pageName: page, schema: { sections: [] } }
           : endpoint === 'config'
             ? { tenantId: portal, locale }
             : { portalName: portal, locale };
   return Response.json({ success: true, data });
}

test('measures both locales and excludes warm-up samples', async () => {
   const requests = [];
   const result = await runBaseline(
      { port: '44311', journeys: '4', clients: '2' },
      async (url, options) => {
         requests.push({ url: new URL(url), options });
         return validResponse(url);
      }
   );

   assert.equal(requests.length, 30);
   assert.ok(
      requests.every(({ url }) => url.origin === 'http://127.0.0.1:44311')
   );
   assert.ok(requests.every(({ options }) => options.redirect === 'error'));
   assert.deepEqual(
      requests.slice(0, 10).map(({ url }) => url.pathname),
      ['fa', 'en'].flatMap(locale =>
         [
            'context',
            'auth-config',
            'config',
            'menus',
            'pages/dashboard/rendered'
         ].map(route => `/api/${locale}/bon3/${route}`)
      )
   );
   assert.equal(result.totals.requests, 20);
   assert.equal(result.totals.failures, 0);
   assert.equal(result.endpoints.rendered.requests, 4);
   assert.ok(result.requestsPerSecond > 0);
   assert.ok(result.journeyLatencyMs.p99 >= result.journeyLatencyMs.p50);
});

test('counts unsuccessful statuses and invalid 200 payloads', async () => {
   let requests = 0;
   const result = await runBaseline(
      { journeys: '1', clients: '1' },
      async url => {
         requests += 1;
         if (requests === 11) return new Response(null, { status: 503 });
         if (requests === 12) return new Response('not JSON');
         if (requests === 13)
            return Response.json({
               success: true,
               data: { tenantId: 'other', locale: 'fa' }
            });
         return validResponse(url);
      }
   );

   assert.equal(result.totals.failures, 3);
   assert.equal(result.totals.failureRate, 0.6);
   assert.deepEqual(result.totals.byStatus, {
      200: 2,
      503: 1,
      'invalid-payload': 2
   });
});

test('refuses traversal, excessive concurrency and failed warm-up', async () => {
   await assert.rejects(runBaseline({ portal: '../unsafe' }), /slugs/);
   await assert.rejects(runBaseline({ clients: '17' }), /--clients/);
   await assert.rejects(
      runBaseline({}, async () => new Response(null, { status: 404 })),
      /Warm-up failed for fa context/
   );
});

test('computes nearest-rank percentiles from an unsorted sample', () => {
   assert.deepEqual(percentiles([90, 2, 1, 3]), { p50: 2, p95: 90, p99: 90 });
});
