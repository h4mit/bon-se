import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
   convertToParamMap,
   provideRouter,
   Router,
   UrlTree
} from '@angular/router';
import { PortalRouteContextService } from '@metabase-workspace/meta/core';
import { PortalAuthService } from '../services/portal-auth.service';
import { portalAuthGuard } from './portal-auth.guard';

describe('portalAuthGuard', () => {
   const route = {
      parent: {
         paramMap: convertToParamMap({ portalName: 'partner', lang: 'fa' })
      }
   } as never;

   it('opens a portal without loading authentication when auth is disabled', async () => {
      const ensureSession = jest.fn();
      const syncSession = jest.fn().mockResolvedValue(undefined);
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: PortalRouteContextService,
               useValue: {
                  load: jest.fn().mockResolvedValue('ready'),
                  context: signal({
                     portalName: 'partner',
                     locale: 'fa',
                     authenticationRequired: false
                  })
               }
            },
            {
               provide: PortalAuthService,
               useValue: {
                  ensureSession,
                  syncSession,
                  sessionUnavailable: signal(false)
               }
            }
         ]
      });
      const result = await TestBed.runInInjectionContext(() =>
         portalAuthGuard(route, { url: '/partner/fa/dashboard' } as never)
      );

      expect(result).toBe(true);
      expect(ensureSession).not.toHaveBeenCalled();
      // Public portals still pick up a sign-in done by the auth widget.
      expect(syncSession).toHaveBeenCalledTimes(1);
   });

   it('lets an admin draft preview through a protected portal without a session', async () => {
      const ensureSession = jest.fn();
      const syncSession = jest.fn().mockResolvedValue(undefined);
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: PortalRouteContextService,
               useValue: {
                  load: jest.fn().mockResolvedValue('ready'),
                  context: signal({
                     portalName: 'partner',
                     locale: 'fa',
                     authenticationRequired: true
                  })
               }
            },
            {
               provide: PortalAuthService,
               useValue: {
                  ensureSession,
                  syncSession,
                  sessionUnavailable: signal(false)
               }
            }
         ]
      });
      const result = await TestBed.runInInjectionContext(() =>
         portalAuthGuard(route, {
            url: '/partner/fa/cards?preview=true&previewToken=abc.def'
         } as never)
      );

      expect(result).toBe(true);
      expect(ensureSession).not.toHaveBeenCalled();
   });

   it('checks the session and redirects to login when auth is required', async () => {
      const ensureSession = jest.fn().mockResolvedValue(false);
      const syncSession = jest.fn().mockResolvedValue(undefined);
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: PortalRouteContextService,
               useValue: {
                  load: jest.fn().mockResolvedValue('ready'),
                  context: signal({
                     portalName: 'partner',
                     locale: 'fa',
                     authenticationRequired: true
                  })
               }
            },
            {
               provide: PortalAuthService,
               useValue: {
                  ensureSession,
                  syncSession,
                  sessionUnavailable: signal(false)
               }
            }
         ]
      });
      jest
         .spyOn(TestBed.inject(Router), 'getCurrentNavigation')
         .mockReturnValue({ id: 42 } as never);

      const result = await TestBed.runInInjectionContext(() =>
         portalAuthGuard(route, { url: '/partner/fa/dashboard' } as never)
      );

      expect(ensureSession).toHaveBeenCalledTimes(1);
      expect(ensureSession).toHaveBeenCalledWith(42);
      expect(result).toBeInstanceOf(UrlTree);
      expect((result as UrlTree).toString()).toBe('/partner/fa/login');
   });

   it('checks the session before opening a protected onboarding page', async () => {
      const ensureSession = jest.fn().mockResolvedValue(true);
      const syncSession = jest.fn().mockResolvedValue(undefined);
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: PortalRouteContextService,
               useValue: {
                  load: jest.fn().mockResolvedValue('ready'),
                  context: signal({
                     portalName: 'partner',
                     locale: 'fa',
                     authenticationRequired: true
                  })
               }
            },
            {
               provide: PortalAuthService,
               useValue: {
                  ensureSession,
                  syncSession,
                  sessionUnavailable: signal(false)
               }
            }
         ]
      });
      jest
         .spyOn(TestBed.inject(Router), 'getCurrentNavigation')
         .mockReturnValue({ id: 43 } as never);

      const result = await TestBed.runInInjectionContext(() =>
         portalAuthGuard(route, {
            url: '/partner/fa/personality-question'
         } as never)
      );

      expect(result).toBe(true);
      expect(ensureSession).toHaveBeenCalledWith(43);
   });

   it('blocks navigation when portal context cannot be loaded', async () => {
      const ensureSession = jest.fn();
      const syncSession = jest.fn().mockResolvedValue(undefined);
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: PortalRouteContextService,
               useValue: {
                  load: jest.fn().mockResolvedValue('unavailable'),
                  context: signal(null)
               }
            },
            {
               provide: PortalAuthService,
               useValue: {
                  ensureSession,
                  syncSession,
                  sessionUnavailable: signal(false)
               }
            }
         ]
      });

      const result = await TestBed.runInInjectionContext(() =>
         portalAuthGuard(route, { url: '/partner/fa/dashboard' } as never)
      );

      expect(result).toBe(false);
      expect(ensureSession).not.toHaveBeenCalled();
   });
});
