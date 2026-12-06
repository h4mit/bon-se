import { provideHttpClient, withXhr } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import { PersonalityOnboardingStatusService } from './personality-onboarding-status.service';

describe('PersonalityOnboardingStatusService', () => {
   const profile = signal<{ phone: string } | null>({ phone: '09120000000' });
   let http: HttpTestingController;
   let service: PersonalityOnboardingStatusService;

   beforeEach(() => {
      profile.set({ phone: '09120000000' });
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(withXhr()),
            provideHttpClientTesting(),
            { provide: PortalAuthService, useValue: { profile } }
         ]
      });
      http = TestBed.inject(HttpTestingController);
      service = TestBed.inject(PersonalityOnboardingStatusService);
   });

   afterEach(() => http.verify());

   it('shares an in-flight status request', async () => {
      const first = service.load('bon3-partner');
      const second = service.load('bon3-partner');

      expect(second).toBe(first);
      http
         .expectOne(request => request.url.includes('onboarding/status'))
         .flush({
            data: { required: true, completed: false }
         });
      await expect(first).resolves.toEqual({
         required: true,
         completed: false
      });
   });

   it('keeps a completed result for the current portal user', async () => {
      const first = service.load('bon3-partner');
      http
         .expectOne(request => request.url.includes('onboarding/status'))
         .flush({
            data: { required: true, completed: true }
         });
      await first;

      await expect(service.load('bon3-partner')).resolves.toEqual({
         required: true,
         completed: true
      });
      http.expectNone(request => request.url.includes('onboarding/status'));
   });

   it('does not reuse completion for another user', async () => {
      const first = service.load('bon3-partner');
      http
         .expectOne(request => request.url.includes('onboarding/status'))
         .flush({
            data: { required: false, completed: false }
         });
      await first;
      profile.set({ phone: '09121111111' });

      const second = service.load('bon3-partner');
      http
         .expectOne(request => request.url.includes('onboarding/status'))
         .flush({
            data: { required: true, completed: false }
         });
      await second;
   });
});
