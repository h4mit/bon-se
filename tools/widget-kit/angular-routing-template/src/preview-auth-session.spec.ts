import { HttpClient, provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WIDGET_AUTH_SESSION_ACTIONS as actions } from '@widget-template/library';
import { createPreviewAuthSession } from './preview-auth-session';
import { createPreviewThemeHost } from './preview-theme-host';

describe('authentication widget preview', () => {
   let http: HttpTestingController;
   let mount: HTMLElement;
   const portal = 'team-portal';

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [provideHttpClient(), provideHttpClientTesting()]
      });
      http = TestBed.inject(HttpTestingController);
      mount = document.body.appendChild(document.createElement('div'));
      document.cookie = 'b3_csrf=local-csrf; path=/';
   });
   afterEach(() => {
      mount.remove();
      document.cookie = 'b3_csrf=; Max-Age=0; path=/';
      http.verify();
   });

   function host() {
      return createPreviewThemeHost(
         mount,
         createPreviewAuthSession(TestBed.inject(HttpClient), mount, portal)
      );
   }
   function profile(portalName = portal) {
      const request = http.expectOne('/api/auth/portal/me');
      expect(request.request.headers.get('X-Bon3-Portal')).toBe(portal);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({ data: { portalName, phone: 'test-user' } });
   }
   it('keeps a display reference through reads, rotates it, and signs out using scoped cookies', async () => {
      const api = host();
      const read = async (action: string) => {
         const result = api.execute<{ token: string }>({ action });
         profile();
         return (await result)[0]?.token;
      };
      const first = await read(actions.current);
      expect(first).toMatch(/^b3ref_[0-9a-f]{32}$/);
      expect(await read(actions.current)).toBe(first);
      expect(await read(actions.rotate)).not.toBe(first);
      const logout = api.execute({ action: actions.signOut });
      profile();
      const request = await vi.waitFor(() =>
         http.expectOne('/api/auth/portal/logout')
      );
      expect(request.request.headers.get('X-CSRF-Token')).toBe('local-csrf');
      expect(request.request.headers.get('X-Bon3-Portal')).toBe(portal);
      expect(request.request.body).toEqual({});
      request.flush({ data: { ok: true } });
      await expect(logout).resolves.toEqual([{ token: null }]);
   });

   it('rejects content mounts, caller-supplied tokens and a stale mount', async () => {
      const api = host();
      await expect(
         createPreviewThemeHost(mount).execute({ action: actions.current })
      ).rejects.toThrow();
      await expect(
         api.execute({ action: actions.rotate, payload: { token: 'custom' } })
      ).rejects.toThrow('auth_session_payload_invalid');
      const stale = api.execute({ action: actions.signOut });
      mount.remove();
      profile();
      await expect(stale).rejects.toThrow('widget_host_unmounted');
      http.expectNone('/api/auth/portal/logout');
   });

   it('reports a BFF outage during sign-out so the widget can retry', async () => {
      const result = host().execute({ action: actions.signOut });
      http
         .expectOne('/api/auth/portal/me')
         .flush(null, { status: 503, statusText: 'Unavailable' });
      await expect(result).rejects.toMatchObject({ status: 503 });
      http.expectNone('/api/auth/portal/logout');
   });

   it('returns null for another portal, a changed session or an anonymous visitor', async () => {
      const api = host();
      let result = api.execute({ action: actions.signOut });
      profile('another-portal');
      await expect(result).resolves.toEqual([{ token: null }]);
      result = api.execute({ action: actions.current });
      document.cookie = 'b3_csrf=changed; path=/';
      profile();
      await expect(result).resolves.toEqual([{ token: null }]);
      document.cookie = 'b3_csrf=; Max-Age=0; path=/';
      await expect(api.execute({ action: actions.current })).resolves.toEqual([
         { token: null }
      ]);
      http.expectNone('/api/auth/portal/logout');
   });
});
