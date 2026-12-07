import { parseArgs } from 'node:util';
import {
   environment,
   percentiles,
   round,
   summarise,
   validData
} from './portal-read-baseline-metrics.mjs';

const defaults = {
   port: '4311',
   portal: 'bon3',
   page: 'dashboard',
   clients: '4',
   journeys: '100'
};
const locales = ['fa', 'en'];

function boundedInteger(value, name, maximum) {
   const number = Number(value);
   if (!/^\d+$/.test(value) || number < 1 || number > maximum)
      throw new Error(`--${name} must be an integer from 1 to ${maximum}`);
   return number;
}

async function probe(url, request, validate) {
   const start = performance.now();
   let status;
   let bytes = 0;
   let passed = false;
   try {
      const response = await request(url, {
         redirect: 'error',
         signal: AbortSignal.timeout(5_000)
      });
      status = String(response.status);
      const body = await response.arrayBuffer();
      bytes = body.byteLength;
      if (response.status === 200) {
         const envelope = JSON.parse(new TextDecoder().decode(body));
         passed = envelope?.success === true && validate(envelope.data);
         if (!passed) status = 'invalid-payload';
      }
   } catch (error) {
      if (error?.name === 'TimeoutError') status = 'timeout';
      else status = status === '200' ? 'invalid-payload' : 'transport';
   }
   return { ms: performance.now() - start, status, bytes, passed };
}

export async function runBaseline(options = {}, request = fetch) {
   const { port, portal, page, clients, journeys } = {
      ...defaults,
      ...options
   };
   const base = `http://127.0.0.1:${boundedInteger(port, 'port', 65_535)}/api`;
   if (![portal, page].every(part => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(part)))
      throw new Error(
         '--portal and --page must be lowercase hyphen-delimited slugs'
      );
   const concurrency = boundedInteger(clients, 'clients', 16);
   const count = boundedInteger(journeys, 'journeys', 1_000);
   if (concurrency > count)
      throw new Error('--clients cannot exceed --journeys');
   const routes = {
      context: 'context',
      'auth-config': 'auth-config',
      config: 'config',
      menus: 'menus',
      rendered: `pages/${page}/rendered`
   };
   const endpoints = Object.keys(routes);
   const samples = Object.fromEntries(
      endpoints.map(endpoint => [endpoint, []])
   );
   const journeyTimes = [];

   async function journey(locale, measured) {
      const start = performance.now();
      for (const endpoint of endpoints) {
         const result = await probe(
            `${base}/${locale}/${portal}/${routes[endpoint]}`,
            request,
            data => validData(endpoint, data, { locale, portal, page })
         );
         if (measured) {
            samples[endpoint].push(result);
         } else if (!result.passed) {
            throw new Error(
               `Warm-up failed for ${locale} ${endpoint} (status ${result.status})`
            );
         }
      }
      if (measured) journeyTimes.push(performance.now() - start);
   }

   for (const locale of locales) await journey(locale, false);
   const start = performance.now();
   const cpuStart = process.cpuUsage();
   let next = 0;
   await Promise.all(
      Array.from({ length: concurrency }, async () => {
         while (next < count) {
            const ordinal = next++;
            await journey(locales[ordinal % locales.length], true);
         }
      })
   );
   const elapsedMs = performance.now() - start;
   const cpu = process.cpuUsage(cpuStart);
   const totals = summarise(Object.values(samples).flat());

   return {
      profile: {
         portal,
         page,
         locales,
         concurrency,
         journeys: count,
         warmUpJourneys: locales.length
      },
      environment: environment(),
      elapsedMs: round(elapsedMs),
      requestsPerSecond: round((totals.requests * 1_000) / elapsedMs),
      driverResources: {
         cpuMs: round((cpu.user + cpu.system) / 1_000),
         peakRssKiB: process.resourceUsage().maxRSS
      },
      totals,
      journeyLatencyMs: percentiles(journeyTimes),
      endpoints: Object.fromEntries(
         endpoints.map(endpoint => [endpoint, summarise(samples[endpoint])])
      )
   };
}

if (import.meta.main) {
   try {
      const options = Object.fromEntries(
         Object.keys(defaults).map(name => [name, { type: 'string' }])
      );
      const { values } = parseArgs({ options });
      const result = await runBaseline(values);
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      if (result.totals.failures > 0) process.exitCode = 1;
   } catch (error) {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
   }
}
