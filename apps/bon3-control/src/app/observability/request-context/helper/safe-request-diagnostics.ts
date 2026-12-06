import type { DiagnosticRequest } from '../types/safe-request-diagnostics.types';

const REDACTED = '[REDACTED]';
const TRUNCATED = '[TRUNCATED]';
const MAX_DEPTH = 5;
const MAX_KEYS = 40;
const MAX_ARRAY_ITEMS = 20;
const MAX_STRING_LENGTH = 256;
const MAX_BODY_BYTES = 64 * 1024;

const SENSITIVE_KEY =
   /(?:^(?:text|title)$|authorization|cookie|password|passwd|secret|token|otp|challenge|phone|mobile|national.?code|first.?name|last.?name|full.?name|email|address|account|iban|sheba|card|pan|cvv|cvc|pin|file|buffer|content|stack)/i;
const SENSITIVE_HEADER =
   /(?:authorization|cookie|api.?key|token|secret|csrf|session)/i;

export function safeRequestDiagnostics(
   req: DiagnosticRequest,
   headers: Headers | DiagnosticRequest['headers'] = req.headers
): Record<string, unknown> {
   const contentType = header(req, 'content-type');
   const contentLength = safeContentLength(header(req, 'content-length'));
   const body = safeRequestBody(req.body, contentType, contentLength);
   return {
      headers: safeHeaders(headers),
      ...(contentType ? { contentType: contentType.slice(0, 128) } : {}),
      ...(contentLength === undefined ? {} : { contentLength }),
      ...(Object.keys(req.query ?? {}).length > 0
         ? { query: redactLogValue(req.query) }
         : {}),
      ...(body === undefined ? {} : { body })
   };
}

export function safeResponseDiagnostics(
   headers: Headers,
   body: Buffer,
   includeBody = true
): Record<string, unknown> {
   const contentType = headers.get('content-type') ?? undefined;
   return {
      headers: safeHeaders(headers),
      body: includeBody
         ? safeResponseBody(body, contentType)
         : { kind: 'omitted', bytes: body.byteLength }
   };
}

export function redactLogValue(value: unknown): unknown {
   return redact(value, undefined, 0, new WeakSet<object>());
}

function safeRequestBody(
   body: unknown,
   contentType: string | undefined,
   contentLength: number | undefined
): unknown {
   if (body === undefined || body === null) return undefined;
   if (contentType?.toLowerCase().startsWith('multipart/form-data')) {
      return {
         kind: 'multipart',
         ...(contentLength === undefined ? {} : { bytes: contentLength })
      };
   }
   if (Buffer.isBuffer(body)) return { kind: 'binary', bytes: body.byteLength };
   if (typeof body !== 'string') return redactLogValue(body);
   if (
      contentType?.toLowerCase().includes('application/json') &&
      Buffer.byteLength(body) <= 8 * 1024
   ) {
      try {
         return redactLogValue(JSON.parse(body) as unknown);
      } catch {
         return { kind: 'invalid_json', bytes: Buffer.byteLength(body) };
      }
   }
   return { kind: 'text', bytes: Buffer.byteLength(body) };
}

function safeResponseBody(body: Buffer, contentType?: string): unknown {
   if (body.byteLength === 0) return null;
   if (body.byteLength > MAX_BODY_BYTES) {
      return { kind: 'truncated', bytes: body.byteLength };
   }
   if (!contentType?.toLowerCase().includes('application/json')) {
      return { kind: 'non_json', bytes: body.byteLength };
   }
   try {
      return redactLogValue(JSON.parse(body.toString('utf8')) as unknown);
   } catch {
      return { kind: 'invalid_json', bytes: body.byteLength };
   }
}

function safeHeaders(
   headers: Headers | DiagnosticRequest['headers']
): Record<string, string> {
   const entries: [string, string][] = [];
   if (headers instanceof Headers) {
      headers.forEach((value, name) => entries.push([name, value]));
   } else {
      Object.entries(headers).forEach(([name, value]) => {
         if (value !== undefined) {
            entries.push([
               name,
               Array.isArray(value) ? value.join(',') : value
            ]);
         }
      });
   }
   return Object.fromEntries(
      entries
         .slice(0, MAX_KEYS)
         .map(([name, value]) => [
            name.toLowerCase(),
            SENSITIVE_HEADER.test(name)
               ? REDACTED
               : value.slice(0, MAX_STRING_LENGTH)
         ])
   );
}

function redact(
   value: unknown,
   key: string | undefined,
   depth: number,
   seen: WeakSet<object>
): unknown {
   if (key && SENSITIVE_KEY.test(key)) return REDACTED;
   if (
      value === null ||
      typeof value === 'boolean' ||
      typeof value === 'number'
   )
      return value;
   if (typeof value === 'string')
      return value.length > MAX_STRING_LENGTH
         ? `${value.slice(0, MAX_STRING_LENGTH)}${TRUNCATED}`
         : value;
   if (typeof value === 'bigint') return value.toString();
   if (typeof value !== 'object') return String(value);
   if (Buffer.isBuffer(value))
      return { kind: 'binary', bytes: value.byteLength };
   if (depth >= MAX_DEPTH) return TRUNCATED;
   if (seen.has(value)) return '[CIRCULAR]';
   seen.add(value);

   if (Array.isArray(value)) {
      const items = value
         .slice(0, MAX_ARRAY_ITEMS)
         .map(item => redact(item, key, depth + 1, seen));
      if (value.length > MAX_ARRAY_ITEMS) items.push(TRUNCATED);
      return items;
   }

   const result: Record<string, unknown> = {};
   const entries = Object.entries(value).slice(0, MAX_KEYS);
   for (const [entryKey, entryValue] of entries) {
      result[entryKey] = redact(entryValue, entryKey, depth + 1, seen);
   }
   if (Object.keys(value).length > MAX_KEYS) result['_truncated'] = true;
   return result;
}

function header(req: DiagnosticRequest, name: string): string | undefined {
   const value = req.headers[name];
   return Array.isArray(value) ? value[0] : value;
}

function safeContentLength(value: string | undefined): number | undefined {
   const parsed = Number(value);
   return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined;
}
