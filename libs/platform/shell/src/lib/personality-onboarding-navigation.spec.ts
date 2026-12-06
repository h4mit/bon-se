import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import {
   Bon3PageService,
   PortalMenuService,
   ServiceCategoryService
} from '@bon3/control-client';
import {
   AppSettingsService,
   PortalRouteContextService,
   RuntimeConfigService
} from '@bon3/core';
import { PortalBrandingService } from '@bon3/portal-runtime';
import { dashboardRefreshGuard } from './guards/dashboard-refresh.guard';
import { personalityOnboardingGuard } from './guards/personality-onboarding.guard';
import { PersonalityOnboardingStatusService } from './services/personality-onboarding-status.service';
import { portalAuthGuard } from './portal-auth/guards/portal-auth.guard';
import { PortalAuthService } from './portal-auth/services/portal-auth.service';
import { portalPageAccessGuard } from './portal-page/guards/portal-page-access.guard';

@Component({
   changeDetection: ChangeDetectionStrategy.OnPush,
   templateUrl: './personality-onboarding-navigation.spec.html'
})
class RoutePage {}

describe('Bon3 Partner onboarding navigation with dashboard authorization refresh', () => {
   const auth = {
      ensureSession: jest.fn(),
      syncSession: jest.fn().mockResolvedValue(undefined),
      refreshSession: jest.fn()
   };
   const onboarding = { load: jest.fn() };
   const pages = { rendered: jest.fn(), refresh: jest.fn() };
   const menu = { refresh: jest.fn() };
   const services = { refresh: jest.fn() };

   beforeEach(() => {
      jest.resetAllMocks();
      auth.ensureSession.mockResolvedValue(true);
      auth.refreshSession.mockResolvedValue(true);
      onboarding.load.mockResolvedValue({ required: true, completed: false });
      pages.rendered.mockReturnValue(of({ schema: { sections: [] } }));
      TestBed.configureTestingModule({
         providers: [
            provideRouter([
               { path: 'not-found', component: RoutePage },
               {
                  path: ':portalName/:lang',
                  children: [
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
                                    canActivate: [dashboardRefreshGuard],
                                    component: RoutePage
                                 },
                                 {
                                    path: ':pagePath',
                                    canActivate: [portalPageAccessGuard],
                                    children: [
                                       { path: '**', component: RoutePage }
                                    ]
                                 }
                              ]
                           }
                        ]
                     }
                  ]
               }
            ]),
            { provide: PortalAuthService, useValue: auth },
            {
               provide: PersonalityOnboardingStatusService,
               useValue: onboarding
            },
            { provide: Bon3PageService, useValue: pages },
            { provide: PortalMenuService, useValue: menu },
            { provide: ServiceCategoryService, useValue: services },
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
            {
               provide: RuntimeConfigService,
               useValue: {
                  config: signal({ tenantId: 'bon3-partner', locale: 'fa' }),
                  portalRoute: (path: string) => `/bon3-partner/fa/${path}`,
                  load: jest.fn().mockResolvedValue(undefined),
                  setPortalChannel: jest.fn()
               }
            },
            { provide: AppSettingsService, useValue: { hydrate: jest.fn() } },
            { provide: PortalBrandingService, useValue: { apply: jest.fn() } }
         ]
      });
   });

   it('redirects incomplete onboarding once without refreshing the dashboard session', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/bon3-partner/fa/dashboard');
      expect(TestBed.inject(Router).url).toBe(
         '/bon3-partner/fa/personality-question'
      );
      expect(onboarding.load).toHaveBeenCalledTimes(1);
      expect(auth.refreshSession).not.toHaveBeenCalled();
      expect(menu.refresh).not.toHaveBeenCalled();

      await harness.navigateByUrl(
         '/bon3-partner/fa/personality-question/questions/1'
      );
      expect(onboarding.load).toHaveBeenCalledTimes(1);
      expect(auth.refreshSession).not.toHaveBeenCalled();
   });

   it('refreshes authorization only after completed onboarding returns to dashboard', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/bon3-partner/fa/dashboard');
      onboarding.load.mockResolvedValue({ required: true, completed: true });
      await harness.navigateByUrl('/bon3-partner/fa/dashboard');
      expect(TestBed.inject(Router).url).toBe('/bon3-partner/fa/dashboard');
      expect(onboarding.load).toHaveBeenCalledTimes(2);
      expect(auth.refreshSession).toHaveBeenCalledTimes(1);
      expect(menu.refresh).toHaveBeenCalledTimes(1);
      expect(services.refresh).toHaveBeenCalledTimes(1);
      // The new dashboard component loads its page; no extra refresh.
      expect(pages.refresh).not.toHaveBeenCalled();
   });

   it('exits to not-found when the onboarding page is unavailable instead of returning to dashboard', async () => {
      pages.rendered.mockReturnValue(of(null));
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/bon3-partner/fa/dashboard');
      expect(TestBed.inject(Router).url).toBe('/not-found');
      expect(onboarding.load).toHaveBeenCalledTimes(1);
      expect(auth.refreshSession).not.toHaveBeenCalled();
   });
});
