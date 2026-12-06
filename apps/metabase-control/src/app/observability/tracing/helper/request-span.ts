import {
   context,
   createContextKey,
   type Attributes,
   type Span
} from '@opentelemetry/api';

const UPSTREAM_SERVICE = createContextKey('metabase.upstream.service');

const requestSpans = new WeakMap<object, Span>();
const requestLabels = new WeakMap<object, Attributes>();
const requestNames = new WeakMap<object, string>();

/** Keeps the request's root span; only it becomes the APM transaction. */
export function rememberRequestSpan(req: object, span: Span): void {
   requestSpans.set(req, span);
}

/** Labels the transaction, and any error recorded for this request. */
export function labelRequest(req: object, labels: Attributes): void {
   requestLabels.set(req, { ...requestLabels.get(req), ...labels });
   requestSpans.get(req)?.setAttributes(labels);
}

/** Names the transaction. Pass only bounded values: every name is a row. */
export function nameRequest(req: object, name: string): void {
   requestNames.set(req, name);
}

/** Runs when the response ends, after the HTTP instrumentation named the span. */
export function applyRequestName(req: object, span: Span): void {
   const name = requestNames.get(req);
   if (name) span.updateName(name);
}

/** Records one error per request, grouped in APM by its API error code. */
export function recordRequestError(
   req: object,
   exception: unknown,
   code: string
): void {
   const failure = exception instanceof Error ? exception : undefined;
   requestSpans.get(req)?.addEvent('exception', {
      ...requestLabels.get(req),
      'exception.type': failure?.name ?? 'UnknownError',
      'exception.message': code,
      ...(failure?.stack ? { 'exception.stacktrace': failure.stack } : {})
   });
}

/** Marks calls made by `run` as calls to this service in the service map. */
export function withUpstreamService<T>(service: string, run: () => T): T {
   return context.with(
      context.active().setValue(UPSTREAM_SERVICE, service),
      run
   );
}

export function upstreamSpanAttributes(): Attributes {
   const service = context.active().getValue(UPSTREAM_SERVICE);
   return typeof service === 'string' ? { 'peer.service': service } : {};
}
