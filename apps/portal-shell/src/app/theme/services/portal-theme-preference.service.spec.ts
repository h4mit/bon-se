import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
   AppSettingsService,
   IntentBus,
   bon3ApiUrl,
   PortalRouteContextService,
   RuntimeConfigService
} from '@bon3/core';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortalThemePreferenceService } from './portal-theme-preference.service';

describe('PortalThemePreferenceService', () => {
   const themeUrl = bon3ApiUrl('auth/portal/theme');
   const settingsState = signal({ theme: 'default' });
   const setTheme = vi.fn((name: string) => settingsState.set({ theme: name }));
   const routeContext = signal({ authenticationRequired: true });
   let viewer = 'user-1';

   beforeEach(() => {
      viewer = 'user-1';
      settingsState.set({ theme: 'default' });
      routeContext.set({ authenticationRequired: true });
      setTheme.mockClear();
   });

   function setup() {
      const intents = new Subject<{ action: string; payload: unknown }>();
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            {
               provide: AppSettingsService,
               useValue: { settings: settingsState, setTheme }
            },
            {
               provide: RuntimeConfigService,
               useValue: {
                  config: () => ({
                     tenantId: 'bon3-partner',
                     theme: 'default',
                     branding: { defaultTheme: 'default' }
                  }),
                  viewer: () => viewer
               }
            },
            {
               provide: PortalRouteContextService,
               useValue: { context: routeContext }
            },
            { provide: IntentBus, useValue: { intents$: intents } }
         ]
      });
      return {
         service: TestBed.inject(PortalThemePreferenceService),
         http: TestBed.inject(HttpTestingController),
         intents
      };
   }

   it('loads and applies the theme stored for the portal user', async () => {
      const { service, http } = setup();
      const result = service.load();
      http.expectOne(themeUrl).flush({
         portalName: 'bon3-partner',
         name: 'sport'
      });

      await result;
      expect(setTheme).toHaveBeenCalledWith('sport');
   });

   it('fetches the saved theme once per viewer across navigations', async () => {
      const { service, http } = setup();
      const first = service.load();
      const concurrent = service.load();
      http
         .expectOne(themeUrl)
         .flush({ portalName: 'bon3-partner', name: 'sport' });
      await Promise.all([first, concurrent]);

      await service.load();
      http.expectNone(themeUrl);

      viewer = 'user-2';
      const next = service.load();
      http
         .expectOne(themeUrl)
         .flush({ portalName: 'bon3-partner', name: 'nature' });
      await next;
      expect(setTheme).toHaveBeenLastCalledWith('nature');
      http.verify();
   });

   it('retries on the next navigation after a failed fetch', async () => {
      const { service, http } = setup();
      const failed = service.load();
      http
         .expectOne(themeUrl)
         .flush(null, { status: 503, statusText: 'Unavailable' });
      await failed;
      expect(setTheme).not.toHaveBeenCalled();

      const retried = service.load();
      http
         .expectOne(themeUrl)
         .flush({ portalName: 'bon3-partner', name: 'sport' });
      await retried;
      expect(setTheme).toHaveBeenCalledWith('sport');
      http.verify();
   });

   it('persists a widget theme selection before applying it', async () => {
      const { service, http } = setup();
      const result = service.set('nature');
      const request = http.expectOne(themeUrl);
      expect(request.request.method).toBe('PUT');
      expect(request.request.body).toEqual({ name: 'nature' });
      request.flush({ portalName: 'bon3-partner', name: 'nature' });

      await expect(result).resolves.toBe('nature');
      expect(setTheme).toHaveBeenCalledWith('nature');
   });

   it('uses the portal default when preference storage is unavailable', async () => {
      settingsState.set({ theme: 'sport' });
      const { service, http } = setup();
      const result = service.load();
      http.expectOne(themeUrl).flush(null, {
         status: 503,
         statusText: 'Unavailable'
      });

      await expect(result).resolves.toBeUndefined();
      expect(setTheme).toHaveBeenCalledWith('default');
   });

   it('keeps public portal themes local', async () => {
      routeContext.set({ authenticationRequired: false });
      const { service, http } = setup();

      await expect(service.set('art')).resolves.toBe('art');
      expect(setTheme).toHaveBeenCalledWith('art');
      http.expectNone(themeUrl);
   });

   it('persists theme changes made by shell settings', () => {
      const { service, http, intents } = setup();
      service.start();

      intents.next({
         action: 'settings.changed',
         payload: {
            changedKeys: ['theme'],
            current: { theme: 'sport' }
         }
      });

      const request = http.expectOne(themeUrl);
      expect(request.request.body).toEqual({ name: 'sport' });
      request.flush({ portalName: 'bon3-partner', name: 'sport' });
   });
});
