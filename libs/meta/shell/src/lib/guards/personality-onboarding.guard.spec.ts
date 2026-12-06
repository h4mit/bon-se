import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { personalityOnboardingGuard } from './personality-onboarding.guard';
import { PersonalityOnboardingStatusService } from '../services/personality-onboarding-status.service';

describe('personalityOnboardingGuard', () => {
   const onboarding = { load: jest.fn() };
   const router = { parseUrl: jest.fn(value => value) };
   const runtime = {
      portalRoute: jest.fn(path => `/metati/fa/${path}`)
   };

   function configure(portalName: string): void {
      TestBed.resetTestingModule();
      jest.clearAllMocks();
      TestBed.configureTestingModule({
         providers: [
            {
               provide: PersonalityOnboardingStatusService,
               useValue: onboarding
            },
            { provide: Router, useValue: router },
            { provide: RuntimeConfigService, useValue: runtime },
            {
               provide: PortalRouteContextService,
               useValue: { context: signal({ portalName, locale: 'fa' }) }
            }
         ]
      });
   }

   function run(url: string) {
      return TestBed.runInInjectionContext(() =>
         personalityOnboardingGuard({} as never, { url } as never)
      );
   }

   it('does not call MetaTi for another portal', async () => {
      configure('partner');

      const result = await run('/partner/fa/dashboard');

      expect(result).toBe(true);
      expect(onboarding.load).not.toHaveBeenCalled();
   });

   it('allows a completed MetaTi profile into dashboard', async () => {
      configure('metati');
      onboarding.load.mockResolvedValue({ completed: true });

      const result = await run('/metati/fa/dashboard');

      expect(result).toBe(true);
      expect(onboarding.load).toHaveBeenCalledWith('metati');
   });

   it('redirects only an authoritative incomplete status', async () => {
      configure('metati');
      onboarding.load.mockResolvedValue({ required: true, completed: false });

      await expect(run('/metati/fa/services/cards')).resolves.toBe(
         '/metati/fa/personality-question'
      );

      onboarding.load.mockRejectedValue(new Error('unavailable'));
      await expect(run('/metati/fa/settings')).resolves.toBe(true);
   });

   it('treats a missing required flag as incomplete onboarding', async () => {
      configure('metati');
      onboarding.load.mockResolvedValue({ completed: false });

      await expect(run('/metati/fa/dashboard')).resolves.toBe(
         '/metati/fa/personality-question'
      );
   });

   it('always allows the onboarding page without calling status', async () => {
      configure('metati');

      await expect(
         run('/metati/fa/personality-question?source=login')
      ).resolves.toBe(true);
      expect(onboarding.load).not.toHaveBeenCalled();
   });

   it('allows onboarding widget child routes without calling status', async () => {
      configure('metati');

      await expect(
         run('/metati/fa/personality-question/questions/1')
      ).resolves.toBe(true);
      expect(onboarding.load).not.toHaveBeenCalled();
   });

   it('redirects the old personality alias to the canonical onboarding page', async () => {
      configure('metati');
      onboarding.load.mockResolvedValue({ required: true, completed: false });

      await expect(run('/metati/fa/personality/')).resolves.toBe(
         '/metati/fa/personality-question'
      );
      expect(onboarding.load).toHaveBeenCalledTimes(1);
   });

   it('allows dashboard when onboarding is not required', async () => {
      configure('metati');
      onboarding.load.mockResolvedValue({ required: false, completed: false });

      await expect(run('/metati/fa/dashboard')).resolves.toBe(true);
      expect(onboarding.load).toHaveBeenCalledTimes(1);
   });
});
