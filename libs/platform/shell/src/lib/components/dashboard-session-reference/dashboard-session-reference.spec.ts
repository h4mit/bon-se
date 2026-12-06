import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LocalizationService, RuntimeConfigService } from '@bon3/core';
import { PortalSessionReferenceService } from '../../portal-auth/services/portal-session-reference.service';
import { DashboardSessionReference } from './dashboard-session-reference';

describe('DashboardSessionReference', () => {
   it('shows the current verified reference on the portal dashboard root only', () => {
      const portal = signal('retail');
      TestBed.configureTestingModule({
         imports: [DashboardSessionReference],
         providers: [
            {
               provide: RuntimeConfigService,
               useValue: {
                  config: () => ({ tenantId: portal() }),
                  portalRoute: (route: string) => `/${portal()}/fa/${route}`
               }
            },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
      const fixture = TestBed.createComponent(DashboardSessionReference);
      const element = fixture.nativeElement as HTMLElement;
      const session = TestBed.inject(PortalSessionReferenceService);
      const navigate = (route: string) => {
         fixture.componentRef.setInput('currentRoute', route);
         fixture.detectChanges();
      };
      navigate('/retail/fa/dashboard');
      expect(element.querySelector('details')).toBeNull();

      document.cookie = 'b3_csrf=dashboard-fixture; Path=/';
      try {
         session.update(
            { phone: '09120000000', portalName: 'retail' },
            'dashboard-fixture'
         );
         fixture.detectChanges();
         expect(element.querySelector('details')?.open).toBe(false);
         expect(element.querySelector('summary')?.textContent).toContain(
            'shell.session_reference'
         );
         expect(element.querySelector('bdi[dir="ltr"]')?.textContent).toBe(
            session.token()
         );
         navigate('/retail/fa/dashboard/widget-flow');
         expect(element.querySelector('details')).toBeNull();
         navigate('/retail/fa/settings');
         expect(element.querySelector('details')).toBeNull();
         portal.set('other');
         navigate('/other/fa/dashboard');
         expect(element.querySelector('details')).toBeNull();
         portal.set('retail');
         navigate('/retail/fa/dashboard');
         session.update(null, null);
         fixture.detectChanges();
         expect(element.querySelector('details')).toBeNull();
      } finally {
         document.cookie = 'b3_csrf=; Max-Age=0; Path=/';
      }
   });
});
