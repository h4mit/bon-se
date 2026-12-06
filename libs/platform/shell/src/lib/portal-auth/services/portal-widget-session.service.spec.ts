import { provideHttpClient, withXhr } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
   Bon3PageService,
   PortalMenuService,
   ServiceCategoryService
} from '@bon3/control-client';
import { RuntimeConfigService } from '@bon3/core';
import { WIDGET_AUTH_SESSION_ACTIONS as sessionActions } from '@bon3/widget-contracts';
import { PortalAuthService } from './portal-auth.service';
import { PortalSessionReferenceService } from './portal-session-reference.service';
import { PortalWidgetSessionService } from './portal-widget-session.service';

describe('assigned widget session reference', () => {
   const portal = 'Partner';
   let sessions: PortalWidgetSessionService;
   let http: HttpTestingController;
   let service: PortalAuthService;
   const setSessionCookie = (value: string | null) => {
      document.cookie = value
         ? `b3_csrf=${value}; path=/`
         : 'b3_csrf=; path=/; max-age=0';
   };
   afterEach(() => {
      http.verify();
      setSessionCookie(null);
   });
   const displayed = () =>
      TestBed.inject(PortalSessionReferenceService).token();
   const verify = (portalName = portal.toLowerCase()) =>
      http
         .expectOne('/api/auth/portal/me')
         .flush({ phone: '09120000000', portalName });
   const current = () =>
      sessions.execute(sessionActions.current, portal, jest.fn());
   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(withXhr()),
            provideHttpClientTesting(),
            { provide: Bon3PageService, useValue: { refresh: jest.fn() } },
            { provide: PortalMenuService, useValue: { refresh: jest.fn() } },
            {
               provide: ServiceCategoryService,
               useValue: { refresh: jest.fn() }
            }
         ]
      });
      sessions = TestBed.inject(PortalWidgetSessionService);
      service = TestBed.inject(PortalAuthService);
      http = TestBed.inject(HttpTestingController);
      jest
         .spyOn(TestBed.inject(RuntimeConfigService), 'config')
         .mockReturnValue({ tenantId: portal } as ReturnType<
            RuntimeConfigService['config']
         >);
   });

   it('issues the displayed reference after verification and rotates only the reference', async () => {
      setSessionCookie('session-one');
      const first = current();
      verify();
      const { token } = await first;
      expect(token).toMatch(/^b3ref_[0-9a-f]{32}$/);
      expect(displayed()).toBe(token);
      const same = current();
      verify();
      await expect(same).resolves.toEqual({ token });
      const rotate = sessions.execute(sessionActions.rotate, portal, jest.fn());
      verify();
      expect((await rotate).token).not.toBe(token);
      expect(displayed()).not.toBe(token);
      setSessionCookie(null);
      await expect(current()).resolves.toEqual({ token: null });
      expect(displayed()).toBeNull();
   });

   it('scopes logout to the verified portal and revokes after BFF success', async () => {
      setSessionCookie('session-one');
      const logout = sessions.execute(
         sessionActions.signOut,
         portal,
         jest.fn()
      );
      verify();
      await new Promise(resolve => setTimeout(resolve));
      const request = http.expectOne('/api/auth/portal/logout');
      expect(request.request.headers.get('X-CSRF-Token')).toBe('session-one');
      expect(request.request.headers.get('X-Bon3-Portal')).toBe(portal);
      expect(request.request.body).toEqual({});
      request.flush({ ok: true });
      await expect(logout).resolves.toEqual({ token: null });
      expect(service.profile()).toBeNull();
      expect(displayed()).toBeNull();
   });

   it('preserves the current reference when logout fails', async () => {
      setSessionCookie('session-one');
      const logout = sessions.execute(
         sessionActions.signOut,
         portal,
         jest.fn()
      );
      verify();
      await new Promise(resolve => setTimeout(resolve));
      const before = displayed();
      http
         .expectOne('/api/auth/portal/logout')
         .flush(null, { status: 503, statusText: 'Unavailable' });
      await expect(logout).rejects.toMatchObject({ status: 503 });
      expect(displayed()).toBe(before);
   });

   it('reports a verification outage during logout and never posts a destructive request', async () => {
      setSessionCookie('session-one');
      const logout = sessions.execute(
         sessionActions.signOut,
         portal,
         jest.fn()
      );
      http
         .expectOne('/api/auth/portal/me')
         .flush(null, { status: 503, statusText: 'Unavailable' });
      await expect(logout).rejects.toMatchObject({ status: 503 });
      http.expectNone('/api/auth/portal/logout');
   });

   it('recognizes a server-expired session even when a readable cookie remains', async () => {
      setSessionCookie('expired');
      const logout = sessions.execute(
         sessionActions.signOut,
         portal,
         jest.fn()
      );
      http
         .expectOne('/api/auth/portal/me')
         .flush(null, { status: 401, statusText: 'Unauthorized' });
      await new Promise(resolve => setTimeout(resolve));
      http
         .expectOne('/api/auth/portal/refresh')
         .flush(null, { status: 401, statusText: 'Unauthorized' });
      await expect(logout).resolves.toEqual({ token: null });
      http.expectNone('/api/auth/portal/logout');
   });

   it('clears a replaced session while the next identity is verified', async () => {
      setSessionCookie('old');
      const first = current();
      verify();
      const { token } = await first;
      setSessionCookie('new');
      const next = current();
      expect(displayed()).toBeNull();
      verify();
      const replacement = await next;
      expect(replacement.token).toMatch(/^b3ref_/);
      expect(replacement.token).not.toBe(token);
   });

   it('withholds references and logout on a different portal or without a session', async () => {
      setSessionCookie('session-one');
      const wrongPortal = sessions.execute(
         sessionActions.signOut,
         portal,
         jest.fn()
      );
      verify('different-portal');
      await expect(wrongPortal).resolves.toEqual({ token: null });
      expect(displayed()).toBeNull();
      setSessionCookie(null);
      await expect(
         sessions.execute(sessionActions.signOut, portal, jest.fn())
      ).resolves.toEqual({ token: null });
      http.expectNone('/api/auth/portal/logout');
   });

   it('checks mount ownership again before posting logout', async () => {
      setSessionCookie('session-one');
      let mounted = true;
      const result = sessions.execute(sessionActions.signOut, portal, () => {
         if (!mounted) throw new Error('widget_host_unmounted');
      });
      mounted = false;
      verify();
      await expect(result).rejects.toThrow('widget_host_unmounted');
      http.expectNone('/api/auth/portal/logout');
   });

   it('rechecks /me before revealing a reference if the session changed in flight', async () => {
      setSessionCookie('old');
      const pending = current();
      setSessionCookie('new');
      verify();
      await new Promise(resolve => setTimeout(resolve));
      expect(displayed()).toBeNull();
      verify('different-portal');
      await expect(pending).resolves.toEqual({ token: null });
   });
});
