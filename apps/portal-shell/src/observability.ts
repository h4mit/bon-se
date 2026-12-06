import type {
   BrowserObservabilityConfig,
   TelemetryLabels
} from './types/observability.types';
import type { ApmBase } from '@elastic/apm-rum';

declare global {
   interface Window {
      MetaBaseTelemetry?: {
         captureError(error: unknown, context?: Record<string, unknown>): void;
      };
   }
}

/** Browser noise with no effect on users; hides real errors in the list. */
const IGNORED_ERROR = /^ResizeObserver loop/;

let activeApm: ApmBase | undefined;
let pendingLabels: TelemetryLabels = {};

/** Labels everything sent from now on; safe to call before the agent loads. */
export function setTelemetryLabels(labels: TelemetryLabels): void {
   pendingLabels = { ...pendingLabels, ...labels };
   activeApm?.addLabels(labels);
}

/** Groups page loads and route changes by page, not by URL. */
export function nameCurrentPage(name: string): void {
   const transaction = activeApm?.getCurrentTransaction();
   if (
      transaction &&
      (transaction.type === 'page-load' || transaction.type === 'route-change')
   ) {
      transaction.name = name;
   }
}

export async function initializeObservability(): Promise<void> {
   const config = await loadConfig();
   if (config?.enabled) {
      const { init: initElasticApm } = await import('@elastic/apm-rum');
      const apm = initElasticApm({
         serviceName: config.serviceName,
         serviceVersion: config.serviceVersion,
         environment: config.environment,
         serverUrl: config.serverUrl,
         transactionSampleRate: config.transactionSampleRate,
         distributedTracingOrigins: config.distributedTracingOrigins,
         propagateTracestate: true
      });

      apm.addFilter(dropIgnoredErrors);
      apm.addLabels(pendingLabels);
      activeApm = apm;
      installTelemetryBridge(apm);
   }
}

async function loadConfig(): Promise<BrowserObservabilityConfig | null> {
   try {
      const response = await fetch('/config/observability.json', {
         credentials: 'same-origin',
         cache: 'no-store'
      });
      if (!response.ok) return null;
      return (await response.json()) as BrowserObservabilityConfig;
   } catch {
      return null;
   }
}

function installTelemetryBridge(apm: ApmBase): void {
   window.MetaBaseTelemetry = {
      captureError(error, context = {}) {
         apm.captureError(toError(error), {
            labels: sanitizeContext(context)
         });
      }
   };
}

const dropIgnoredErrors: Parameters<ApmBase['addFilter']>[0] = payload => {
   const errors: unknown = payload['errors'];
   return Array.isArray(errors)
      ? {
           ...payload,
           errors: errors.filter(
              (item: { exception?: { message?: string } }) =>
                 !IGNORED_ERROR.test(item.exception?.message ?? '')
           )
        }
      : payload;
};

/** Keeps the message of a thrown object, which String() turns into [object Object]. */
export function toError(error: unknown): Error {
   if (error instanceof Error) return error;
   if (typeof error === 'string') return new Error(error);
   const details = error as { message?: unknown; code?: unknown } | null;
   const message = details?.message ?? details?.code;
   return new Error(typeof message === 'string' ? message : 'non_error_thrown');
}

function sanitizeContext(
   context: Record<string, unknown>
): Record<string, string | number | boolean> {
   const safe: Record<string, string | number | boolean> = {};
   for (const [key, value] of Object.entries(context)) {
      if (
         typeof value === 'string' ||
         typeof value === 'number' ||
         typeof value === 'boolean'
      ) {
         safe[key] = typeof value === 'string' ? value.slice(0, 256) : value;
      }
   }
   return safe;
}
