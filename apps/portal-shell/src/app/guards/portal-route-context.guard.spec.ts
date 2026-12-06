import { TestBed } from '@angular/core/testing';
import {
   ActivatedRouteSnapshot,
   convertToParamMap,
   Router,
   RouterStateSnapshot,
   UrlTree
} from '@angular/router';
import {
   AppSettingsService,
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import type { RuntimeChannel } from '@metabase-workspace/meta/core';
import { PortalBrandingService } from '@metabase-workspace/meta/portal-runtime';
import { portalRouteContextGuard } from './portal-route-context.guard';
import {
   isPortalViewportAllowed,
   MAX_TABLET_VIEWPORT_WIDTH
} from '../utils/portal-viewport.policy';

describe('portal route viewport policy', () => {
   it.each<RuntimeChannel>(['pwa', 'android', 'ios'])(
      'allows %s through tablet width and rejects larger viewports',
      channel => {
         expect(
            isPortalViewportAllowed(channel, MAX_TABLET_VIEWPORT_WIDTH)
         ).toBe(true);
         expect(
            isPortalViewportAllowed(channel, MAX_TABLET_VIEWPORT_WIDTH + 1)
         ).toBe(false);
      }
   );

   it.each<RuntimeChannel>(['web', 'kiosk', 'agent', 'widget'])(
      'does not constrain the %s channel by viewport width',
      channel => {
         expect(isPortalViewportAllowed(channel, 1920)).toBe(true);
      }
   );

   it('applies favicon on login routes and clears it for an unknown portal without loading runtime config', async () => {
      const context = { portalName: 'a', channel: 'web', favicon: 'icon-a' };
      const routeContext = {
         load: vi.fn().mockResolvedValue('ready'),
         context: vi.fn().mockImplementation(() => context),
         clearLocalAccessDenied: vi.fn()
      };
      const runtime = {
         config: vi.fn().mockReturnValue({}),
         setRouteContext: vi.fn(),
         setPortalChannel: vi.fn(),
         load: vi.fn()
      };
      TestBed.configureTestingModule({
         providers: [
            {
               provide: Router,
               useValue: { createUrlTree: vi.fn().mockReturnValue({}) }
            },
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: PortalRouteContextService, useValue: routeContext },
            { provide: AppSettingsService, useValue: { hydrate: vi.fn() } }
         ]
      });
      const run = (portalName: string) =>
         TestBed.runInInjectionContext(() =>
            portalRouteContextGuard(
               {
                  paramMap: convertToParamMap({ portalName, lang: 'fa' })
               } as ActivatedRouteSnapshot,
               { url: `/${portalName}/fa/login` } as RouterStateSnapshot
            )
         );
      try {
         await run('a');
         expect(
            document.head.querySelector<HTMLLinkElement>('link[rel~="icon"]')
               ?.href
         ).toContain('/api/assets/icon-a');
         context.portalName = 'b';
         context.favicon = 'icon-b';
         await run('b');
         expect(
            document.head.querySelector<HTMLLinkElement>('link[rel~="icon"]')
               ?.href
         ).toContain('/api/assets/icon-b');
         routeContext.load.mockResolvedValue('not_found');
         await run('missing');
         expect(
            document.head.querySelector<HTMLLinkElement>('link[rel~="icon"]')
               ?.href
         ).toContain('/favicon.ico?v=3');
         expect(
            document.head.querySelectorAll('link[rel~="icon"]')
         ).toHaveLength(1);
         expect(runtime.load).not.toHaveBeenCalled();
      } finally {
         document.head
            .querySelectorAll('link[rel~="icon"]')
            .forEach(icon => icon.remove());
      }
   });

   it('redirects a desktop-sized PWA request to the forbidden page', async () => {
      const forbiddenTree = {} as UrlTree;
      const router = {
         createUrlTree: vi.fn().mockReturnValue(forbiddenTree)
      };
      const runtime = {
         config: vi.fn().mockReturnValue({}),
         setRouteContext: vi.fn(),
         setPortalChannel: vi.fn()
      };
      const branding = { applyFavicon: vi.fn() };
      const routeContext = {
         load: vi.fn().mockResolvedValue('ready'),
         context: vi
            .fn()
            .mockReturnValue({ channel: 'pwa', favicon: 'portal-icon' }),
         setLocalAccessDenied: vi.fn(),
         clearLocalAccessDenied: vi.fn()
      };
      TestBed.configureTestingModule({
         providers: [
            { provide: PortalBrandingService, useValue: branding },
            { provide: Router, useValue: router },
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: PortalRouteContextService, useValue: routeContext },
            {
               provide: AppSettingsService,
               useValue: { hydrate: vi.fn() }
            }
         ]
      });
      vi.stubGlobal('innerWidth', MAX_TABLET_VIEWPORT_WIDTH + 1);
      const route = {
         paramMap: convertToParamMap({ portalName: 'metabank', lang: 'fa' })
      } as ActivatedRouteSnapshot;

      const result = await TestBed.runInInjectionContext(() =>
         portalRouteContextGuard(route, {
            url: '/metabank/fa/dashboard'
         } as RouterStateSnapshot)
      );

      expect(result).toBe(forbiddenTree);
      expect(branding.applyFavicon).toHaveBeenNthCalledWith(1);
      expect(branding.applyFavicon).toHaveBeenLastCalledWith('portal-icon');
      expect(routeContext.setLocalAccessDenied).toHaveBeenCalledWith(
         expect.objectContaining({
            status: 403,
            code: 'portal_viewport_denied'
         })
      );
      expect(router.createUrlTree).toHaveBeenCalledWith(['/forbidden'], {
         queryParams: { returnUrl: '/metabank/fa/dashboard' }
      });
      vi.unstubAllGlobals();
   });
});
