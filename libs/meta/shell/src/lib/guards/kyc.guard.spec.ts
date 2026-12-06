import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap, Router } from '@angular/router';
import {
   LocalizationService,
   RuntimeConfigService,
   ToastService
} from '@metabase-workspace/meta/core';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import { kycGuard } from './kyc.guard';

describe('kycGuard', () => {
   const toast = { error: jest.fn() };
   const router = {
      parseUrl: jest.fn(value => value),
      currentNavigation: jest.fn(() => ({ id: 1 }))
   };
   const profile = signal<{ kyc_level: string | null | undefined } | null>(
      null
   );
   const config = signal<Record<string, unknown>>({});
   const runtime = {
      config,
      portalRoute: jest.fn(path => `/portal/fa/${path}`)
   };
   const refreshSession = jest.fn().mockResolvedValue(true);
   const markSessionUnavailable = jest.fn();

   beforeEach(() => {
      jest.clearAllMocks();
      profile.set(null);
      config.set({ kycEnabled: false });
      TestBed.configureTestingModule({
         providers: [
            {
               provide: PortalAuthService,
               useValue: { profile, refreshSession, markSessionUnavailable }
            },
            { provide: ToastService, useValue: toast },
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: LocalizationService, useValue: { t: jest.fn() } },
            { provide: Router, useValue: router }
         ]
      });
   });

   it('skips the route guard when only backend checks are selected', async () => {
      config.set({ kycEnabled: true, kycChecks: ['layout', 'proxy'] });

      expect(await run()).toBe(true);
      expect(toast.error).not.toHaveBeenCalled();
   });

   it('keeps legacy enabled portals guarded', async () => {
      config.set({ kycEnabled: true });
      profile.set({ kyc_level: 'registered' });

      expect(await run()).toBe('/portal/fa/kyc-required');
      expect(toast.error).not.toHaveBeenCalled();
   });

   it('sends an unauthenticated visitor to the KYC status page when route checks are on', async () => {
      config.set({ kycEnabled: true });
      profile.set(null);

      expect(await run()).toBe('/portal/fa/kyc-required');
   });

   it('lets a verified user through', async () => {
      config.set({ kycEnabled: true });
      profile.set({ kyc_level: 'verified' });

      expect(await run()).toBe(true);
   });

   it('refreshes the session before deciding, so a stale cached profile is never trusted', async () => {
      profile.set({ kyc_level: 'verified' });

      await run();

      expect(refreshSession).toHaveBeenCalledWith(1);
   });

   it('sends the user to session-unavailable when a freshly-loaded profile has no kyc_level', async () => {
      profile.set({ kyc_level: undefined });

      expect(await run()).toBe('/portal/fa/session-unavailable');
      expect(markSessionUnavailable).toHaveBeenCalledTimes(1);
      expect(toast.error).not.toHaveBeenCalled();
   });

   function run() {
      const route = { paramMap: convertToParamMap({ pagePath: 'transfer' }) };
      return TestBed.runInInjectionContext(() =>
         kycGuard(route as never, {} as never)
      );
   }
});
