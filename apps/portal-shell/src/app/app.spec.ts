import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { PortalRouteContextService } from '@metabase-workspace/meta/core';
import { App } from './app';

describe('App', () => {
   const router = {
      url: '/metabank/fa/dashboard',
      events: new Subject(),
      navigate: vi.fn(),
      navigateByUrl: vi.fn(),
      parseUrl: vi.fn().mockReturnValue({ queryParams: {} })
   };
   const routeContext = {
      context: vi.fn().mockReturnValue(null),
      accessError: vi.fn().mockReturnValue(null),
      setLocalAccessDenied: vi.fn(),
      clearLocalAccessDenied: vi.fn()
   };

   beforeEach(async () => {
      vi.clearAllMocks();
      router.url = '/metabank/fa/dashboard';
      routeContext.context.mockReturnValue(null);
      routeContext.accessError.mockReturnValue(null);
      await TestBed.configureTestingModule({
         imports: [App],
         providers: [
            {
               provide: Router,
               useValue: router
            },
            {
               provide: PortalRouteContextService,
               useValue: routeContext
            }
         ]
      }).compileComponents();
   });

   afterEach(() => vi.unstubAllGlobals());

   it('should create the root application', async () => {
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('redirects an active PWA portal when resize exceeds tablet width', async () => {
      routeContext.context.mockReturnValue({
         portalName: 'metabank',
         locale: 'fa',
         channel: 'pwa'
      });
      vi.stubGlobal('innerWidth', 1025);
      const fixture = TestBed.createComponent(App);

      window.dispatchEvent(new Event('resize'));
      await fixture.whenStable();

      expect(routeContext.setLocalAccessDenied).toHaveBeenCalledWith(
         expect.objectContaining({
            status: 403,
            code: 'portal_viewport_denied'
         })
      );
      expect(router.navigate).toHaveBeenCalledWith(['/forbidden'], {
         queryParams: { returnUrl: '/metabank/fa/dashboard' },
         replaceUrl: true
      });
   });

   it('returns from a viewport 403 after resizing back to tablet width', async () => {
      routeContext.context.mockReturnValue({
         portalName: 'metabank',
         locale: 'fa',
         channel: 'pwa'
      });
      routeContext.accessError.mockReturnValue({
         status: 403,
         code: 'portal_viewport_denied'
      });
      router.url = '/forbidden?returnUrl=%2Fmetabank%2Ffa%2Fdashboard';
      router.parseUrl.mockReturnValue({
         queryParams: { returnUrl: '/metabank/fa/dashboard' }
      });
      vi.stubGlobal('innerWidth', 1024);
      const fixture = TestBed.createComponent(App);

      window.dispatchEvent(new Event('resize'));
      await fixture.whenStable();

      expect(routeContext.clearLocalAccessDenied).toHaveBeenCalled();
      expect(router.navigateByUrl).toHaveBeenCalledWith(
         '/metabank/fa/dashboard',
         { replaceUrl: true }
      );
   });
});
