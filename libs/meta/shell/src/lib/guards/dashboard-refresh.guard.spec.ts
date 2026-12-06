import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import {
   PortalMenuService,
   ServiceCategoryService
} from '@metabase-workspace/control/client';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import {
   AppSettingsService,
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { PortalBrandingService } from '@metabase-workspace/meta/portal-runtime';
import { dashboardRefreshGuard } from './dashboard-refresh.guard';

interface Setup {
   authenticationRequired?: boolean;
   previousUrl?: string;
   targetUrl?: string;
   signedIn?: boolean;
   session?: Promise<boolean>;
}

function setup({
   authenticationRequired = false,
   previousUrl = '/partner/fa/services/cards',
   targetUrl = '/partner/fa/dashboard',
   signedIn = false,
   session = Promise.resolve(true)
}: Setup = {}) {
   document.cookie = signedIn
      ? 'mb_csrf=marker; path=/'
      : 'mb_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
   const config = { tenantId: 'partner', locale: 'fa' as const };
   const auth = { refreshSession: jest.fn(() => session) };
   const menu = { refresh: jest.fn() };
   const services = { refresh: jest.fn() };
   const runtime = {
      config: signal(config),
      load: jest.fn().mockResolvedValue(undefined),
      setPortalChannel: jest.fn(),
      portalRoute: (path: string) => `/partner/fa/${path}`
   };
   const settings = { hydrate: jest.fn() };
   const branding = { apply: jest.fn() };
   TestBed.configureTestingModule({
      providers: [
         provideRouter([]),
         { provide: PortalAuthService, useValue: auth },
         { provide: PortalMenuService, useValue: menu },
         { provide: ServiceCategoryService, useValue: services },
         { provide: RuntimeConfigService, useValue: runtime },
         {
            provide: PortalRouteContextService,
            useValue: {
               load: jest.fn().mockResolvedValue('ready'),
               context: signal({ authenticationRequired, channel: 'web' })
            }
         },
         { provide: AppSettingsService, useValue: settings },
         { provide: PortalBrandingService, useValue: branding }
      ]
   });
   const router = TestBed.inject(Router);
   Object.defineProperty(router, 'currentNavigation', {
      value: () => ({ id: 42 }),
      configurable: true
   });
   Object.defineProperty(router, 'url', {
      get: () => previousUrl,
      configurable: true
   });
   const run = () =>
      TestBed.runInInjectionContext(() =>
         dashboardRefreshGuard({} as never, { url: targetUrl } as never)
      );
   return { auth, menu, services, runtime, settings, branding, config, run };
}

describe('dashboardRefreshGuard', () => {
   afterEach(() => TestBed.resetTestingModule());

   it('loads portal state and fresh menus when entering the dashboard', async () => {
      const { run, runtime, settings, branding, menu, services, config } =
         setup();

      await expect(run()).resolves.toBe(true);

      expect(runtime.setPortalChannel).toHaveBeenCalledWith('web');
      expect(runtime.load).toHaveBeenCalledTimes(1);
      expect(settings.hydrate).toHaveBeenCalledWith(config);
      expect(branding.apply).toHaveBeenCalledWith(config);
      expect(menu.refresh).toHaveBeenCalledTimes(1);
      expect(services.refresh).toHaveBeenCalledTimes(1);
   });

   it('does not ask an anonymous visitor of a public portal for a session', async () => {
      const { run, auth } = setup();

      await run();

      expect(auth.refreshSession).not.toHaveBeenCalled();
   });

   it.each([true, false])(
      'waits for fresh authorization on a private portal (success=%s)',
      async success => {
         let finish!: (value: boolean) => void;
         const { run, auth, menu, runtime } = setup({
            authenticationRequired: true,
            session: new Promise<boolean>(resolve => (finish = resolve))
         });

         const result = run();
         await Promise.resolve();
         expect(auth.refreshSession).toHaveBeenCalledWith(42);
         expect(menu.refresh).not.toHaveBeenCalled();
         finish(success);

         const resolved = await result;
         if (success) expect(resolved).toBe(true);
         else expect(resolved.toString()).toBe('/partner/fa/login');
         expect(menu.refresh).toHaveBeenCalledTimes(success ? 1 : 0);
         expect(runtime.load).toHaveBeenCalledTimes(success ? 1 : 0);
      }
   );

   it('re-checks a signed-in viewer on a public portal', async () => {
      const { run, auth } = setup({ signedIn: true });

      await expect(run()).resolves.toBe(true);

      expect(auth.refreshSession).toHaveBeenCalledWith(42);
   });

   it('does not reload the session for steps of a widget flow', async () => {
      const { run, auth, menu, runtime } = setup({
         signedIn: true,
         previousUrl: '/partner/fa/dashboard/kyc/selfie',
         targetUrl: '/partner/fa/dashboard/kyc/confirm'
      });

      await expect(run()).resolves.toBe(true);

      expect(auth.refreshSession).not.toHaveBeenCalled();
      expect(menu.refresh).not.toHaveBeenCalled();
      expect(runtime.load).not.toHaveBeenCalled();
   });

   it('reloads the viewer when a widget flow returns to the dashboard', async () => {
      const { run, auth, menu, services, runtime } = setup({
         signedIn: true,
         previousUrl: '/partner/fa/dashboard/kyc/confirm'
      });

      await expect(run()).resolves.toBe(true);

      expect(auth.refreshSession).toHaveBeenCalledWith(42);
      expect(menu.refresh).not.toHaveBeenCalled();
      expect(services.refresh).not.toHaveBeenCalled();
      expect(runtime.load).not.toHaveBeenCalled();
   });
});
