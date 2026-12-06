import { SKIP_PORTAL_CONTEXT } from '../tokens/skip-portal-context.token';
import { HttpContext, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { RuntimeConfigService } from '../../runtime/services/runtime-config';
import {
   bon3ControlInterceptor,
   resolveCsrfToken,
   resolveRequestLanguage
} from './bon3-control.interceptor';

describe('bon3ControlInterceptor', () => {
   it('adds the resolved portal context without a browser token', async () => {
      TestBed.configureTestingModule({
         providers: [
            {
               provide: RuntimeConfigService,
               useValue: {
                  channel: () => 'web',
                  config: () => ({ tenantId: 'bon3', locale: 'fa' })
               }
            }
         ]
      });
      const next = vi.fn().mockReturnValue(of(new HttpResponse()));

      await firstValueFrom(
         TestBed.runInInjectionContext(() =>
            bon3ControlInterceptor(
               new HttpRequest('GET', '/api/payments/v1/accounts'),
               next
            )
         )
      );

      const forwarded = next.mock.calls[0][0] as HttpRequest<unknown>;
      expect(forwarded.headers.get('X-Bon3-Portal')).toBe('bon3');
      expect(forwarded.headers.has('Authorization')).toBe(false);
   });

   it.each(['/api/auth/control/login', '/api/admin/portals'])(
      'does not attach portal identity to control-plane request %s',
      async url => {
         TestBed.configureTestingModule({
            providers: [
               {
                  provide: RuntimeConfigService,
                  useValue: {
                     channel: () => 'web',
                     config: () => ({ tenantId: 'bon3', locale: 'fa' })
                  }
               }
            ]
         });
         const next = vi.fn().mockReturnValue(of(new HttpResponse()));

         await firstValueFrom(
            TestBed.runInInjectionContext(() =>
               bon3ControlInterceptor(new HttpRequest('GET', url), next)
            )
         );

         const forwarded = next.mock.calls[0][0] as HttpRequest<unknown>;
         expect(forwarded.headers.has('X-Bon3-Portal')).toBe(false);
      }
   );

   it('supports explicitly portal-independent shared auth requests', async () => {
      TestBed.configureTestingModule({
         providers: [
            {
               provide: RuntimeConfigService,
               useValue: {
                  channel: () => 'web',
                  config: () => ({ tenantId: 'bon3', locale: 'fa' })
               }
            }
         ]
      });
      const next = vi.fn().mockReturnValue(of(new HttpResponse()));
      const request = new HttpRequest('POST', '/api/auth/logout', null, {
         context: new HttpContext().set(SKIP_PORTAL_CONTEXT, true)
      });

      await firstValueFrom(
         TestBed.runInInjectionContext(() =>
            bon3ControlInterceptor(request, next)
         )
      );

      const forwarded = next.mock.calls[0][0] as HttpRequest<unknown>;
      expect(forwarded.headers.has('X-Bon3-Portal')).toBe(false);
   });
});

describe('resolveRequestLanguage', () => {
   it('uses the active localized route before the runtime fallback', () => {
      expect(resolveRequestLanguage('/api/en/bon3/config', 'fa')).toBe('en');
      expect(resolveRequestLanguage('/api/fa/bon3/config', 'en')).toBe('fa');
   });

   it('uses the active runtime locale for API routes without a locale', () => {
      expect(resolveRequestLanguage('/api/auth/portal/me', 'en')).toBe('en');
      expect(resolveRequestLanguage('/api/auth/portal/me', 'fa')).toBe('fa');
   });

   it('fails closed to Persian for unsupported locale values', () => {
      expect(resolveRequestLanguage('/api/auth/portal/me', 'de')).toBe('fa');
   });
});

describe('resolveCsrfToken', () => {
   it('adds the CSRF cookie only to mutating requests', () => {
      const cookies = 'site-consent=yes; b3_csrf=token%2Bvalue';
      expect(resolveCsrfToken('POST', cookies)).toBe('token+value');
      expect(resolveCsrfToken('PATCH', cookies)).toBe('token+value');
      expect(resolveCsrfToken('GET', cookies)).toBeUndefined();
   });

   it('does not invent a token when the cookie is absent', () => {
      expect(resolveCsrfToken('DELETE', 'site-consent=yes')).toBeUndefined();
   });
});
