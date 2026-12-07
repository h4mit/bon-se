import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LocalizationService } from '@bon3/core';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { PageLayoutBuilderApi } from '../page-layout-builder/services/page-layout-builder.api';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';
import { Dashboard } from './dashboard';

const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;

describe('Dashboard', () => {
   const permissions = signal<string[]>([]);

   const pages = vi.fn((portal: string) =>
      of([
         {
            pageName: `${portal}-home`,
            labelEn: `${portal} home`,
            labelFa: `${portal} خانه`,
            path: '/home',
            status: 'published',
            version: 3
         }
      ])
   );

   beforeEach(async () => {
      pages.mockClear();
      permissions.set(['pages.read']);
      await TestBed.configureTestingModule({
         imports: [Dashboard],
         providers: [
            provideRouter([]),
            { provide: PageLayoutBuilderApi, useValue: { pages } },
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
      expect(pages).not.toHaveBeenCalled();
   });

   it('switches the page catalog with the portal and limits editing by permission', async () => {
      const selection = TestBed.inject(ControlPortalSelectionService);
      const portals = ['first', 'second'].map(portalName => ({
         portalName,
         displayName: portalName,
         status: 'active' as const,
         supportedLanguages: ['fa', 'en']
      }));
      selection.setPortals(portals);
      selection.select('first');
      const fixture = TestBed.createComponent(Dashboard);
      fixture.detectChanges();
      await fixture.whenStable();
      const page: HTMLElement = fixture.nativeElement;
      expect(page.querySelector('tbody')?.textContent).toContain('first');
      expect(
         page.querySelector('a[href="/services/layouts/first-home"]')
      ).toBeNull();

      selection.select('second');
      permissions.set(['pages.read', 'pages.write']);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(pages.mock.calls).toEqual([['first'], ['second']]);
      expect(page.querySelector('tbody')?.textContent).not.toContain('first');
      expect(
         page.querySelector('a[href="/services/layouts/second-home"]')
      ).toBeTruthy();

      permissions.set([]);
      fixture.detectChanges();
      expect(page.querySelector('mcp-dashboard-pages')).toBeNull();
   });
});
