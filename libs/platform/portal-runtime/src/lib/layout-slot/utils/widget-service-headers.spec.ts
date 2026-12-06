import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { widgetServiceHeaders } from './widget-service-headers';

describe('widgetServiceHeaders', () => {
   it('adds the widget identity without idempotency for reads', () => {
      const headers = widgetServiceHeaders('game-widget', {
         serviceKey: 'personality',
         version: 'v1'
      });

      expect(headers.get('X-Bon3-Widget')).toBe('game-widget');
      expect(headers.has('Idempotency-Key')).toBe(false);
   });

   it('preserves a mutation idempotency key', () => {
      const headers = widgetServiceHeaders('game-widget', {
         serviceKey: 'personality',
         version: 'v1',
         method: 'POST',
         idempotencyKey: 'game-action-1'
      });

      expect(headers.get('Idempotency-Key')).toBe('game-action-1');
   });

   it('creates a mutation idempotency key when absent', () => {
      const headers = widgetServiceHeaders(
         'game-widget',
         { serviceKey: 'personality', version: 'v1', method: 'PATCH' },
         () => 'generated-key'
      );

      expect(headers.get('Idempotency-Key')).toBe('generated-key');
   });

   it('rejects unsafe idempotency keys', () => {
      expect(() =>
         widgetServiceHeaders('game-widget', {
            serviceKey: 'personality',
            version: 'v1',
            method: 'DELETE',
            idempotencyKey: 'invalid key'
         })
      ).toThrow('invalid_widget_idempotency_key');
   });
});
