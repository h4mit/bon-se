import { CONTROL_CLIENT_RUNTIME } from '@metabase-workspace/control/client';
import {
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';
import {
   PortalMenuService,
   type PortalMenuItem
} from '@metabase-workspace/control/client';
import { PortalPage, shouldExitUnavailablePage } from './portal-page';
import { PortalLogoutService } from '../../../portal-auth/services/portal-logout.service';
import { PageLayout } from '@metabase-workspace/meta/portal-runtime';

describe('PortalPage', () => {
   let fixture: ComponentFixture<PortalPage>;
   const parentParamMap = new BehaviorSubject(
      convertToParamMap({ pagePath: 'dashboard' })
   );
   let menuItems: Subject<PortalMenuItem[]>;
   let logout: jest.Mock;
   const portalContext = signal({ authenticationRequired: false });

   beforeEach(async () => {
      parentParamMap.next(convertToParamMap({ pagePath: 'dashboard' }));
      menuItems = new Subject<PortalMenuItem[]>();
      logout = jest.fn().mockResolvedValue(undefined);
      portalContext.set({ authenticationRequired: false });
      await TestBed.configureTestingModule({
         imports: [PortalPage],
         providers: [
            {
               provide: CONTROL_CLIENT_RUNTIME,
               useExisting: RuntimeConfigService
            },
            {
               // The deployment's runtime configuration (loaded at startup).
               provide: RuntimeConfigService,
               useValue: {
                  config: () => ({
                     tenantId: 'metabank',
                     locale: 'fa',
                     settings: {},
                     features: {}
                  }),
                  channel: () => 'web',
                  viewer: () => 'anonymous',
                  portalRoute: (path: string) => `/metabank/fa/${path}`
               }
            },
            {
               provide: ActivatedRoute,
               useValue: {
                  paramMap: new BehaviorSubject(convertToParamMap({})),
                  parent: { paramMap: parentParamMap }
               }
            },
            {
               provide: PortalMenuService,
               useValue: { listVisible: () => menuItems }
            },
            {
               provide: PortalLogoutService,
               useValue: { run: logout }
            },
            {
               provide: PortalRouteContextService,
               useValue: { context: portalContext }
            }
         ]
      }).compileComponents();
      fixture = TestBed.createComponent(PortalPage);
      fixture.detectChanges();
   });

   it('creates', () => {
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('reads the dynamic page path from its parent wildcard route', () => {
      expect(fixture.componentInstance.pageId()).toBe('dashboard');

      parentParamMap.next(convertToParamMap({ pagePath: 'ekyc' }));
      fixture.detectChanges();

      expect(fixture.componentInstance.pageId()).toBe('ekyc');
   });

   it('signs out before sending an unavailable page to login', async () => {
      menuItems.next([]);
      portalContext.set({ authenticationRequired: true });
      fixture.detectChanges();
      const router = TestBed.inject(Router);
      const navigate = jest
         .spyOn(router, 'navigateByUrl')
         .mockResolvedValue(true);

      const pageLayout = fixture.debugElement.query(By.directive(PageLayout))
         .componentInstance as PageLayout;
      pageLayout.retryUnavailable();
      await fixture.whenStable();

      expect(logout).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/metabank/fa/login', {
         replaceUrl: true
      });
   });

   it('keeps retry for public pages and exits an expired protected session', async () => {
      menuItems.next([]);
      await fixture.whenStable();
      const pageLayout = () =>
         fixture.debugElement.query(By.directive(PageLayout))
            .componentInstance as PageLayout;

      expect(pageLayout().exitOnUnavailable()).toBe(false);

      // Session refresh may already have cleared the profile; the portal's
      // server-owned auth requirement remains the recovery source of truth.
      portalContext.set({ authenticationRequired: true });
      fixture.detectChanges();

      expect(pageLayout().exitOnUnavailable()).toBe(true);
   });

   it('never exits a control-portal draft preview', () => {
      expect(
         shouldExitUnavailablePage(
            true,
            '/metabank/fa/dashboard?preview=true&previewToken=a.b'
         )
      ).toBe(false);
      expect(shouldExitUnavailablePage(false, '/metabank/fa/dashboard')).toBe(
         false
      );
      expect(shouldExitUnavailablePage(true, '/metabank/fa/dashboard')).toBe(
         true
      );
      expect(
         shouldExitUnavailablePage(
            true,
            '/metabank/fa/dashboard?preview=true&previewToken=invalid'
         )
      ).toBe(true);
   });

   it('waits for menu classification before rendering a menu page', async () => {
      expect(fixture.componentInstance.menuStateResolved()).toBe(false);
      expect(fixture.nativeElement.querySelector('lib-page-layout')).toBeNull();

      menuItems.next([
         { route: TestBed.inject(Router).url.split('?')[0] } as PortalMenuItem
      ]);
      await fixture.whenStable();

      expect(fixture.componentInstance.menuStateResolved()).toBe(true);
      expect(fixture.componentInstance.isMenuPage()).toBe(true);
      expect(
         fixture.nativeElement.querySelector('lib-page-layout')
      ).not.toBeNull();
   });
});
