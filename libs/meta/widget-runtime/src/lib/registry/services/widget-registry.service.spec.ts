import { TestBed } from '@angular/core/testing';
import {
   normalizeWidgetScriptUrl,
   WidgetRegistryService
} from './widget-registry.service';

describe('WidgetRegistryService', () => {
   it('uses the current portal origin for BFF-owned widget assets', () => {
      const registry = TestBed.inject(WidgetRegistryService);

      registry.registerRemote({
         widgetId: 'payment',
         elementTag: 'mbw-payment',
         scriptUrl:
            'https://old-control.example/api/assets/widget-release-id?locale=fa'
      });

      expect(registry.resolve('payment')).toMatchObject({
         scriptUrl: '/api/assets/widget-release-id?locale=fa'
      });
   });

   it('keeps external CDN widget URLs unchanged', () => {
      expect(
         normalizeWidgetScriptUrl('https://cdn.example/widgets/payment.js')
      ).toBe('https://cdn.example/widgets/payment.js');
   });

   it('normalizes the legacy admin asset route', () => {
      expect(
         normalizeWidgetScriptUrl(
            'https://control.example/api/admin/portal-catalog/assets/widget-id'
         )
      ).toBe('/api/assets/widget-id');
   });
});
