import { availableParallelism, cpus, totalmem } from 'node:os';

export function environment() {
   return {
      node: process.version,
      os: process.platform,
      architecture: process.arch,
      cpu: cpus()[0]?.model,
      availableParallelism: availableParallelism(),
      totalMemoryBytes: totalmem()
   };
}

export function round(value) {
   return Math.round(value * 1_000) / 1_000;
}

export function percentiles(samples) {
   const latency = samples.toSorted((a, b) => a - b);
   const percentile = rank =>
      round(latency[Math.ceil(rank * latency.length) - 1]);
   return {
      p50: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99)
   };
}

export function summarise(samples) {
   const failures = samples.filter(sample => !sample.passed).length;
   const byStatus = {};
   for (const sample of samples) {
      byStatus[sample.status] = (byStatus[sample.status] ?? 0) + 1;
   }
   return {
      requests: samples.length,
      failures,
      failureRate: round(failures / samples.length),
      latencyMs: percentiles(samples.map(sample => sample.ms)),
      maxDecodedResponseBytes: Math.max(...samples.map(sample => sample.bytes)),
      byStatus
   };
}

export function validData(endpoint, data, { locale, portal, page }) {
   if (endpoint === 'menus') return Array.isArray(data);
   if (endpoint === 'rendered') {
      return data?.pageName === page && Array.isArray(data.schema?.sections);
   }
   if (endpoint === 'config')
      return data?.tenantId === portal && data.locale === locale;
   return data?.portalName === portal && data.locale === locale;
}
