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
      const brand = fixture.nativeElement.querySelector('.brand');
      expect(brand.textContent).toContain('Bon3 Control');
      expect(brand.textContent).toContain('Bon3');
      expect(brand.querySelector('img')?.getAttribute('src')).toBe(
         '/logos/Bon3-Symbol.svg'
      );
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
