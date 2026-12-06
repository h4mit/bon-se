import { HttpHeaders } from '@angular/common/http';
import { WidgetServiceRequest } from '@metabase-workspace/meta/widget-contracts';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function widgetServiceHeaders(
   widgetId: string,
   request: WidgetServiceRequest,
   createId: () => string = () => crypto.randomUUID()
): HttpHeaders {
   let headers = new HttpHeaders({ 'X-Metabase-Widget': widgetId });
   const method = request.method ?? 'GET';
   if (!MUTATION_METHODS.has(method)) return headers;
   const key = request.idempotencyKey ?? createId();
   if (!isValidIdempotencyKey(key)) {
      throw new Error('invalid_widget_idempotency_key');
   }
   headers = headers.set('Idempotency-Key', key);
   return headers;
}

function isValidIdempotencyKey(value: string): boolean {
   return (
      value.length > 0 && value.length <= 200 && /^[\x21-\x7e]+$/.test(value)
   );
}
