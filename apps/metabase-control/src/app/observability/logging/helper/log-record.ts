import { trace } from '@opentelemetry/api';
import { isRecord } from '@metabase-workspace/control/validators';
import {
   currentRequestId,
   currentTraceId
} from '../../request-context/middleware/request-context.middleware';
import type { LogRecordInput } from '../types/log-record.types';

const ECS_VERSION = '8.11.0';
const MAX_DYNAMIC_VALUE_LENGTH = 4096;
const TRUNCATED = '[TRUNCATED]';

/**
 * These hold upstream-defined JSON whose types change between documents.
 * Elasticsearch rejects a document whose field type conflicts with the mapping
 * and every new key grows it, so they are stored as one bounded string.
 */
const DYNAMIC_FIELDS = new Set(['body', 'query']);
/** Upstream codes mix numbers and strings; a mapping accepts only one. */
const KEYWORD_FIELDS = new Set(['code', 'responseCode']);

/**
 * Builds one ECS document, for the collector that reads the pod's stdout.
 * Application fields stay under `metabase` so they cannot conflict with the
 * ECS mapping. Reads the request context, so call it inside the request.
 */
export function logRecord(input: LogRecordInput): Record<string, unknown> {
   const fields = isRecord(input.message) ? input.message : {};
   const {
      event,
      message,
      tags,
      requestId,
      traceId,
      durationMs,
      path,
      method,
      status,
      user,
      portal,
      lang,
      error,
      ...application
   } = fields;
   const spanContext = trace.getActiveSpan()?.spanContext();
   const failure = errorFields(
      input.message instanceof Error ? input.message : error,
      input.stack
   );
   return compact({
      '@timestamp': input.timestamp,
      log: { level: ecsLevel(input.level), logger: input.logger },
      message: messageText(input.message, message, event),
      ecs: { version: ECS_VERSION },
      service: {
         name: process.env.OTEL_SERVICE_NAME,
         version: process.env.OTEL_SERVICE_VERSION,
         environment: process.env.METABASE_ENVIRONMENT
      },
      event: {
         action: event,
         dataset: input.dataset,
         duration:
            typeof durationMs === 'number'
               ? Math.round(durationMs * 1_000_000)
               : undefined
      },
      trace: { id: traceId ?? currentTraceId() ?? spanContext?.traceId },
      span: { id: spanContext?.spanId },
      http: {
         request: { id: requestId ?? currentRequestId(), method },
         response: { status_code: status }
      },
      url: { path },
      user: { name: user },
      labels: { portal, lang },
      tags,
      error: failure.ecs,
      metabase: normalized({
         ...application,
         ...(failure.details ? { failure: failure.details } : {})
      })
   });
}

function ecsLevel(level: string): string {
   return level === 'log' ? 'info' : level;
}

function messageText(input: unknown, message: unknown, event: unknown): string {
   if (typeof input === 'string') return input;
   if (input instanceof Error) return input.message;
   if (!isRecord(input)) return String(input);
   if (typeof message === 'string') return message;
   return typeof event === 'string' ? event : 'log';
}

function errorFields(
   value: unknown,
   stack: string | undefined
): { ecs?: Record<string, unknown>; details?: Record<string, unknown> } {
   if (value instanceof Error) {
      return {
         ecs: {
            type: value.name,
            message: value.message,
            stack_trace: stack ?? value.stack
         }
      };
   }
   if (typeof value === 'string') {
      return { ecs: { message: value, stack_trace: stack } };
   }
   if (!isRecord(value)) {
      return stack ? { ecs: { stack_trace: stack } } : {};
   }
   const { code, message, exceptionType, ...details } = value;
   return {
      ecs: {
         code: code === undefined ? undefined : String(code),
         type: exceptionType,
         message,
         stack_trace: stack
      },
      details
   };
}

function normalized(value: Record<string, unknown>): Record<string, unknown> {
   return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
         key,
         normalizedField(key, item)
      ])
   );
}

function normalizedField(key: string, value: unknown): unknown {
   if (value === undefined || value === null) return undefined;
   if (DYNAMIC_FIELDS.has(key)) return boundedText(value);
   if (KEYWORD_FIELDS.has(key)) return String(value);
   return isRecord(value) ? normalized(value) : value;
}

function boundedText(value: unknown): string {
   const text = typeof value === 'string' ? value : JSON.stringify(value);
   return text.length > MAX_DYNAMIC_VALUE_LENGTH
      ? `${text.slice(0, MAX_DYNAMIC_VALUE_LENGTH)}${TRUNCATED}`
      : text;
}

/** Drops unset and empty values, so a line holds only what is known. */
function compact(value: Record<string, unknown>): Record<string, unknown> {
   const entries = Object.entries(value).flatMap(
      ([key, item]): [string, unknown][] => {
         const kept = isRecord(item) ? compact(item) : item;
         return isEmpty(kept) ? [] : [[key, kept]];
      }
   );
   return Object.fromEntries(entries);
}

function isEmpty(value: unknown): boolean {
   return (
      value === undefined ||
      value === null ||
      value === '' ||
      (isRecord(value) && Object.keys(value).length === 0)
   );
}

/** One line per document: a value JSON cannot encode must not lose the log. */
export function writeLogRecord(
   output: NodeJS.WritableStream,
   record: Record<string, unknown>
): void {
   try {
      output.write(`${JSON.stringify(record)}\n`);
   } catch {
      output.write(
         `${JSON.stringify({
            '@timestamp': new Date().toISOString(),
            log: { level: 'error' },
            message: 'log.serialization_failed'
         })}\n`
      );
   }
}
