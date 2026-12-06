import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter } from '@angular/router';
import { PortalRouteContextService } from '@metabase-workspace/meta/core';
import { PortalAuthService } from '../services/portal-auth.service';
import { portalAuthGuard } from './portal-auth.guard';

describe('portalAuthGuard route context', () => {
   it('loads MetaTi from a nested route without falling back to MetaBank', async () => {
      const load = jest.fn().mockResolvedValue('ready');
      const root = {
         parent: null,
         paramMap: convertToParamMap({ portalName: 'metati', lang: 'fa' })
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
                     portalName: 'metati',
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
                  url: '/metati/fa/dashboard'
               } as never
            )
         )
      ).resolves.toBe(true);
      expect(load).toHaveBeenCalledWith('metati', 'fa');
      expect(load).not.toHaveBeenCalledWith('metabank', 'fa');
   });
});
