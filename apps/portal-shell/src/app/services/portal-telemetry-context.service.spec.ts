import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RuntimeConfigService } from '@bon3/core';
import { describe, expect, it, vi } from 'vitest';
import {
   PortalTelemetryContext,
   telemetryPageName
} from './portal-telemetry-context.service';

describe('PortalTelemetryContext', () => {
   it('reads the configuration only after it has loaded', async () => {
      let finishLoading = (): void => undefined;
      const config = vi.fn(() => ({ tenantId: 'bon3', locale: 'fa' }));
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: RuntimeConfigService,
               useValue: {
                  config,
                  channel: () => 'web',
                  initializeRouteContext: () =>
                     new Promise<void>(resolve => {
                        finishLoading = resolve;
                     })
               }
            }
         ]
      });

      const started = TestBed.inject(PortalTelemetryContext).start();
      TestBed.tick();
      expect(config).not.toHaveBeenCalled();

      finishLoading();
      await started;
      TestBed.tick();
      expect(config).toHaveBeenCalled();
   });
});

describe('telemetryPageName', () => {
   it.each([
      ['/bon3/fa/dashboard', '/dashboard'],
      ['/bon3/fa/cards/123?tab=1#top', '/cards/*'],
      ['/fa/cards', '/cards'],
      ['/bon3/fa', '/'],
      ['/', '/']
   ])('names %s as %s', (url, page) => {
      expect(telemetryPageName(url, 'bon3', 'fa')).toBe(page);
   });
});
