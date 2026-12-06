import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';
import { Dashboard } from './dashboard';

const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;

describe('Dashboard', () => {
   const permissions = signal<string[]>([]);

   beforeEach(async () => {
      permissions.set(['pages.read']);
      await TestBed.configureTestingModule({
         imports: [Dashboard],
         providers: [
            provideRouter([]),
            { provide: LocalizationService, useValue: i18nMock },
            {
               provide: ControlAuthService,
               useValue: {
                  hasPermission: (permission: string) =>
                     permissions().includes(permission)
               }
            }
         ]
      }).compileComponents();
      TestBed.inject(ControlPortalSelectionService).select('');
   });

   afterEach(() => {
      TestBed.inject(ControlPortalSelectionService).select('');
   });

   it('shows the selected portal and offers only authorized tools', () => {
      const selection = TestBed.inject(ControlPortalSelectionService);
      selection.setPortals([
         {
            portalName: 'bon3',
            displayName: 'Bon3',
            status: 'active',
            defaultLang: 'fa'
         }
      ]);
      selection.select('bon3');
      permissions.set(['pages.read', 'pages.write']);
      const fixture = TestBed.createComponent(Dashboard);
      fixture.detectChanges();

      const page: HTMLElement = fixture.nativeElement;
      expect(page.querySelector('.portal-context')?.textContent).toContain(
         'Bon3'
      );
      expect(page.querySelector('a[href="/services/pages"]')).toBeTruthy();
      expect(page.querySelector('a[href="/services/layouts"]')).toBeTruthy();
      expect(page.querySelector('a[href="/services/registry"]')).toBeNull();
      expect(page.querySelector('a[href="/services/releases"]')).toBeNull();
   });

   it('keeps global tools available when a portal is absent', () => {
      permissions.set(['pages.read', 'pages.write', 'admin.manage']);
      const fixture = TestBed.createComponent(Dashboard);
      fixture.detectChanges();

      const page: HTMLElement = fixture.nativeElement;
      expect(page.querySelector('.portal-context')?.textContent).toContain(
         'control.portals.no_portal_selected'
      );
      expect(page.querySelector('a[href="/services/pages"]')).toBeNull();
      expect(page.querySelector('a[href="/services/layouts"]')).toBeNull();
      expect(page.querySelector('a[href="/services/registry"]')).toBeTruthy();
   });
});
