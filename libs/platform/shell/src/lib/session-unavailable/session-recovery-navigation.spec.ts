import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CONTROL_CLIENT_RUNTIME } from '@bon3/control-client';
import {
   AppSettingsService,
   PortalRouteContextService,
   RuntimeConfigService,
   ToastService,
   LocalizationService
} from '@bon3/core';
import { PortalBrandingService } from '@bon3/portal-runtime';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import { portalAuthGuard } from '../portal-auth/guards/portal-auth.guard';
import { dashboardRefreshGuard } from '../guards/dashboard-refresh.guard';
import { personalityOnboardingGuard } from '../guards/personality-onboarding.guard';
import { kycGuard } from '../guards/kyc.guard';
import { SessionUnavailable } from './components/session-unavailable/session-unavailable';

@Component({
   changeDetection: ChangeDetectionStrategy.OnPush,
   templateUrl: './session-recovery-navigation.spec.html'
})
class PortalPage {}

const api = '/api';
const meUrl = `${api}/auth/portal/me`;
const onboardingUrl = `${api}/personality/v1/pet/onboarding/status`;
const menuUrl = `${api}/fa/bon3-partner/menus`;
const servicesUrl = `${api}/portal/bon3-partner/service-category`;
const pageUrl = `${api}/fa/bon3-partner/pages/dashboard/rendered`;

describe('portal session recovery through real guards and HTTP clients', () => {
   let http: HttpTestingController;
   let auth: PortalAuthService;
   const runtime = {
      config: signal({ tenantId: 'bon3-partner', locale: 'fa' }),
      portalRoute: (path: string) => `/bon3-partner/fa/${path}`,
      channel: () => 'web',
      load: jest.fn().mockResolvedValue(undefined),
      setPortalChannel: jest.fn(),
      viewer: jest.fn().mockReturnValue('anonymous'),
      setViewer: jest.fn(),
      setWidgetPermissions: jest.fn()
   };

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(withXhr()),
            provideHttpClientTesting(),
            provideRouter([
               {
                  path: ':portalName/:lang',
                  children: [
                     {
                        path: 'session-unavailable',
                        component: SessionUnavailable
                     },
                     { path: 'login', component: PortalPage },
                     {
                        path: '',
                        canActivate: [portalAuthGuard],
                        canActivateChild: [portalAuthGuard],
                        children: [
                           {
                              path: '',
                              canActivateChild: [personalityOnboardingGuard],
                              children: [
                                 {
                                    path: 'dashboard',
                                    component: PortalPage,
                                    canActivate: [dashboardRefreshGuard]
                                 },
                                 { path: 'ekyc', component: PortalPage },
                                 {
                                    path: 'personality-question',
                                    component: PortalPage
                                 },
                                 {
                                    path: 'transfers',
                                    component: PortalPage,
                                    canActivate: [kycGuard]
                                 }
                              ]
                           }
                        ]
                     }
                  ]
               }
            ]),
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: CONTROL_CLIENT_RUNTIME, useValue: runtime },
            {
               provide: PortalRouteContextService,
               useValue: {
                  load: jest.fn().mockResolvedValue('ready'),
                  context: signal({
                     portalName: 'bon3-partner',
                     locale: 'fa',
                     authenticationRequired: true
                  })
               }
            },
            { provide: AppSettingsService, useValue: { hydrate: jest.fn() } },
            { provide: PortalBrandingService, useValue: { apply: jest.fn() } },
            { provide: ToastService, useValue: { error: jest.fn() } },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
      http = TestBed.inject(HttpTestingController);
      auth = TestBed.inject(PortalAuthService);
   });

   afterEach(() => http.verify());
   const tick = () => new Promise(resolve => setTimeout(resolve));

   async function login(harness: RouterTestingHarness): Promise<void> {
      const start = auth.start('test-user', 'test-password');
      http
         .expectOne(`${api}/auth/portal/start`)
         .flush({ expiresIn: 120, otpLength: 5 });
      await start;
      const verify = auth.verify('12345');
      http.expectOne(`${api}/auth/portal/verify-otp`).flush({});
      await verify;
      const widget = harness.navigateByUrl('/bon3-partner/fa/ekyc');
      await tick();
      http
         .expectOne(meUrl)
         .flush({ phone: 'test-user', kyc_level: 'registered' });
      await tick();
      http.expectOne(onboardingUrl).flush({ data: { completed: true } });
      await widget;
   }

   it('sends a never-authenticated visitor to login, not session-unavailable, when the backend errors', async () => {
      const harness = await RouterTestingHarness.create();
      const navigation = harness.navigateByUrl('/bon3-partner/fa/dashboard');
      await tick();
      http
         .expectOne(meUrl)
         .flush({}, { status: 503, statusText: 'Unavailable' });
      await navigation;
      expect(TestBed.inject(Router).url).toBe('/bon3-partner/fa/login');
      expect(auth.profile()).toBeNull();
      http.expectNone(onboardingUrl);
   });

   it.each([401, 503])(
      'sends the user to login when refresh fails with %s, even mid-portal',
      async status => {
         const harness = await RouterTestingHarness.create();
         await login(harness);

         document.cookie = 'b3_csrf=test-token; path=/';
         const navigation = harness.navigateByUrl('/bon3-partner/fa/dashboard');
         await tick();
         http
            .expectOne(meUrl)
            .flush({}, { status: 401, statusText: 'Unauthorized' });
         await tick();
         http
            .expectOne(`${api}/auth/portal/refresh`)
            .flush({}, { status, statusText: 'Failed' });
         await navigation;
         expect(TestBed.inject(Router).url).toBe('/bon3-partner/fa/login');
         expect(auth.profile()).toBeNull();
      }
   );

   it('retries incomplete onboarding without looping after login', async () => {
      const start = auth.start('test-user', 'test-password');
      http
         .expectOne(`${api}/auth/portal/start`)
         .flush({ expiresIn: 120, otpLength: 5 });
      await start;
      const verify = auth.verify('12345');
      http.expectOne(`${api}/auth/portal/verify-otp`).flush({});
      await verify;

      const harness = await RouterTestingHarness.create();
      const navigation = harness.navigateByUrl('/bon3-partner/fa/dashboard');
      await tick();
      http
         .expectOne(meUrl)
         .flush({ phone: 'test-user', kyc_level: 'registered' });
      await tick();
      http
         .expectOne(onboardingUrl)
         .flush({ data: { required: true, completed: false } });
      await navigation;
      expect(TestBed.inject(Router).url).toBe(
         '/bon3-partner/fa/personality-question'
      );
      http.expectNone(meUrl);
      http.expectNone(onboardingUrl);
   });

   it('shows session-unavailable for a menu page when the profile is missing kyc_level, and retry returns to the dashboard', async () => {
      const harness = await RouterTestingHarness.create();
      const start = auth.start('test-user', 'test-password');
      http
         .expectOne(`${api}/auth/portal/start`)
         .flush({ expiresIn: 120, otpLength: 5 });
      await start;
      const verify = auth.verify('12345');
      http.expectOne(`${api}/auth/portal/verify-otp`).flush({});
      await verify;
      const widget = harness.navigateByUrl('/bon3-partner/fa/ekyc');
      await tick();
      http.expectOne(meUrl).flush({ phone: 'test-user' }); // kyc_level absent
      await tick();
      http.expectOne(onboardingUrl).flush({ data: { completed: true } });
      await widget;

      const navigation = harness.navigateByUrl('/bon3-partner/fa/transfers');
      await tick();
      // kycGuard always refreshes before deciding, so a stale cached
      // profile is never mistaken for a genuinely incomplete one.
      http.expectOne(meUrl).flush({ phone: 'test-user' }); // kyc_level still absent
      await navigation;
      expect(TestBed.inject(Router).url).toBe(
         '/bon3-partner/fa/session-unavailable'
      );
      expect(auth.sessionUnavailable()).toBe(true);

      const error = harness.routeDebugElement!
         .componentInstance as SessionUnavailable;
      const retry = error.retry();
      await tick();
      http
         .expectOne(meUrl)
         .flush({ phone: 'test-user', kyc_level: 'verified' });
      await retry;
      expect(TestBed.inject(Router).url).toBe('/bon3-partner/fa/dashboard');
      expect(auth.sessionUnavailable()).toBe(false);
      // menu/services/pages refresh() only fires HTTP once something
      // subscribes to their observables, which this test doesn't need to
      // exercise - it's covered separately.
      http.expectNone(menuUrl);
      http.expectNone(servicesUrl);
      http.expectNone(pageUrl);
   });
});
