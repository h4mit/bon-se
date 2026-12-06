import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter } from '@angular/router';
import { PortalRouteContextService } from '@bon3/core';
import { PortalAuthService } from '../services/portal-auth.service';
import { portalAuthGuard } from './portal-auth.guard';

describe('portalAuthGuard route context', () => {
   it('loads Bon3 Partner from a nested route without falling back to Bon3', async () => {
      const load = jest.fn().mockResolvedValue('ready');
      const root = {
         parent: null,
         paramMap: convertToParamMap({ portalName: 'bon3-partner', lang: 'fa' })
      };
      const intermediate = {
         parent: root,
         paramMap: convertToParamMap({})
      };
      const route = {
         parent: intermediate,
         paramMap: convertToParamMap({})
      };
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: PortalRouteContextService,
               useValue: {
                  load,
                  context: signal({
                     portalName: 'bon3-partner',
                     locale: 'fa',
                     authenticationRequired: false
                  })
               }
            },
            {
               provide: PortalAuthService,
               useValue: {
                  ensureSession: jest.fn(),
                  syncSession: jest.fn().mockResolvedValue(undefined)
               }
            }
         ]
      });

      await expect(
         TestBed.runInInjectionContext(() =>
            portalAuthGuard(
               route as never,
               {
                  url: '/bon3-partner/fa/dashboard'
               } as never
            )
         )
      ).resolves.toBe(true);
      expect(load).toHaveBeenCalledWith('bon3-partner', 'fa');
      expect(load).not.toHaveBeenCalledWith('bon3', 'fa');
   });
});
