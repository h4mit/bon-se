import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AdminControlService } from '@bon3/control-client';
import { LocalizationService } from '@bon3/core';
import { of } from 'rxjs';
import { ControlAuthService } from '../../../auth/services/control-auth.service';
import { ControlShell } from './control-shell';

const i18nMock = {
   t: (key: string) => (key === 'control.brand.name' ? 'Bon3 Control' : key)
} as unknown as LocalizationService;
const authMock = {
   profile: signal({
      phone: '09121234567',
      roles: ['admin'],
      permissions: ['admin.manage']
   }),
   hasPermission: vi.fn(() => true),
   logout: vi.fn(() => Promise.resolve())
} as unknown as ControlAuthService;
const adminMock = {
   listPortals: vi.fn(() =>
      of([
         {
            portalName: 'bon3',
            displayName: 'Bon3',
            status: 'active',
            defaultLang: 'fa'
         }
      ])
   )
} as unknown as AdminControlService;
describe('ControlShell', () => {
   beforeEach(async () => {
      vi.clearAllMocks();
      await TestBed.configureTestingModule({
         imports: [ControlShell, RouterModule.forRoot([])],
         providers: [
            { provide: LocalizationService, useValue: i18nMock },
            { provide: ControlAuthService, useValue: authMock },
            { provide: AdminControlService, useValue: adminMock }
         ]
      }).compileComponents();
   });

   it('should create', () => {
      const fixture = TestBed.createComponent(ControlShell);
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('shows Bon3 Control and the selected portal name', async () => {
      const fixture = TestBed.createComponent(ControlShell);
      await fixture.whenStable();
      fixture.componentInstance.selectPortal('bon3');
      await fixture.whenStable();
      const host: HTMLElement = fixture.nativeElement;
      const brand = host.querySelector('.brand')!;
      expect(brand.querySelector('.brand-wordmark')?.getAttribute('alt')).toBe(
         'Bon3 Control'
      );
      expect(brand.querySelector('.brand-symbol')?.getAttribute('src')).toBe(
         '/logos/Bon3-Symbol.svg'
      );
      const picker = host.querySelector<HTMLSelectElement>(
         '#control-portal-picker'
      )!;
      expect(picker.selectedOptions[0].textContent?.trim()).toBe('Bon3');
      expect(host.querySelector('.context-action')?.getAttribute('href')).toBe(
         '/services/portals/bon3'
      );
   });

   it('disables portal-specific links until selection and excludes unauthorized routes', async () => {
      vi.mocked(authMock.hasPermission).mockImplementation(
         permission => permission === 'pages.read'
      );
      const fixture = TestBed.createComponent(ControlShell);
      try {
         fixture.componentInstance.selectPortal('');
         await fixture.whenStable();
         const host: HTMLElement = fixture.nativeElement;
         expect(
            host
               .querySelector('nav [aria-disabled="true"]')
               ?.hasAttribute('href')
         ).toBe(false);
         expect(host.querySelector('nav a[href="/users"]')).toBeNull();
         expect(
            host.querySelector('nav a[href="/services/docs"]')
         ).not.toBeNull();
         expect(host.querySelector('.context-action')).toBeNull();
         expect(host.querySelector('.primary-nav')).toBeNull();
         fixture.componentInstance.selectPortal('bon3');
         await fixture.whenStable();
         expect(
            host.querySelector('.primary-nav a')?.getAttribute('href')
         ).toBe('/dashboard');
      } finally {
         vi.mocked(authMock.hasPermission).mockReturnValue(true);
      }
   });

   it('opens the actual profile with keyboard dismissal and logout', async () => {
      const fixture = TestBed.createComponent(ControlShell);
      await fixture.whenStable();
      const host: HTMLElement = fixture.nativeElement;
      const trigger = host.querySelector<HTMLButtonElement>('.profile-toggle')!;
      const panel = host.querySelector<HTMLElement>('#control-profile-panel')!;
      trigger.click();
      await fixture.whenStable();
      expect(panel.hidden).toBe(false);
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      const logout = panel.querySelector('button')!;
      logout.focus();
      logout.dispatchEvent(
         new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
      await fixture.whenStable();
      expect(panel.hidden).toBe(true);
      expect(document.activeElement).toBe(trigger);
      trigger.click();
      await fixture.whenStable();
      logout.click();
      await fixture.whenStable();
      expect(authMock.logout).toHaveBeenCalledOnce();
   });

   it('keeps global management navigation independent from portal selection', () => {
      const fixture = TestBed.createComponent(ControlShell);
      const globalRoutes = [
         '/users',
         '/audit',
         '/services/registry',
         '/services/portals',
         '/services/releases',
         '/services/docs'
      ];
      expect(
         fixture.componentInstance.navItems.find(
            item => item.route === '/audit'
         )?.permission
      ).toBe('admin.manage');
      expect(
         fixture.componentInstance.navItems
            .filter(item => globalRoutes.includes(item.route))
            .every(item => item.requiresPortal === false)
      ).toBe(true);
   });
});
