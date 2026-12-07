import { RuntimeConfigService } from '@bon3/core';
import {
   ComponentFixture,
   DeferBlockBehavior,
   DeferBlockState,
   TestBed
} from '@angular/core/testing';
import { signal } from '@angular/core';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import { PageLayoutBuilderApi } from '../../../page-layout-builder/services/page-layout-builder.api';
import { ADMIN_CONTROL_API_BASE } from '@bon3/control-client';
import { provideHttpClient } from '@angular/common/http';
import { PageCatalog } from './page-catalog';

describe('PageCatalog', () => {
   let fixture: ComponentFixture<PageCatalog>;
   const portal = signal('');

   beforeEach(async () => {
      portal.set('');
      await TestBed.configureTestingModule({
         deferBlockBehavior: DeferBlockBehavior.Manual,
         imports: [PageCatalog],
         providers: [
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ tenantId: '', locale: 'fa' }) }
            },
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: ADMIN_CONTROL_API_BASE, useValue: '/api' },
            {
               provide: PageLayoutBuilderApi,
               useValue: { widgets: () => Promise.resolve([]) }
            },
            {
               provide: ControlPortalSelectionService,
               useValue: {
                  selectedPortalName: portal,
                  selectedPortal: () => null
               }
            }
         ]
      }).compileComponents();
      fixture = TestBed.createComponent(PageCatalog);
      fixture.detectChanges();
   });
   afterEach(() => {
      window.lottie = undefined;
      vi.unstubAllGlobals();
   });
   it('creates', () => {
      expect(fixture.componentInstance).toBeTruthy();
   });
   it('cancels pages for the previous portal and clears pages when deselected', async () => {
      const http = TestBed.inject(HttpTestingController);
      portal.set('first');
      TestBed.tick();
      const first = http.expectOne('/api/page-layout/portal/first/pages');
      portal.set('second');
      TestBed.tick();
      expect(first.cancelled).toBe(true);
      http
         .expectOne('/api/page-layout/portal/second/pages')
         .flush([{ pageName: 'new', widgets: [] }]);
      await fixture.whenStable();
      expect(
         fixture.componentInstance.pages().map(page => page.pageName)
      ).toEqual(['new']);
      portal.set('');
      TestBed.tick();
      expect(fixture.componentInstance.pages()).toEqual([]);
      http.verify();
   });

   it('renders .lottie page icons with the animation preview', async () => {
      window.lottie = { loadAnimation: vi.fn() };
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
      const http = TestBed.inject(HttpTestingController);
      portal.set('portal');
      TestBed.tick();
      http.expectOne('/api/page-layout/portal/portal/pages').flush([
         {
            pageName: 'transfer',
            path: 'transfer',
            labelFa: 'انتقال',
            labelEn: 'Transfer',
            status: 'published',
            version: 1,
            showInMenu: true,
            icon: 'page-icon-asset',
            iconType: 'lottie',
            widgets: []
         }
      ]);
      await fixture.whenStable();
      const [iconPreview] = await fixture.getDeferBlocks();
      await iconPreview.render(DeferBlockState.Complete);

      const icon = fixture.nativeElement.querySelector(
         '.page-card .page-icon'
      ) as HTMLElement;
      expect(icon.querySelector('mcp-page-icon-lottie-preview')).toBeTruthy();
      expect(icon.matches('img')).toBe(false);
      http.verify();
   });

   it('shows the stable reference error when page deletion is rejected', async () => {
      const http = TestBed.inject(HttpTestingController);
      portal.set('portal');
      TestBed.tick();
      http.expectOne('/api/page-layout/portal/portal/pages').flush([]);
      fixture.componentInstance.pageToDelete.set({
         pageName: 'transfer',
         path: 'transfer',
         category: 'pages',
         icon: 'transfer',
         order: 1,
         labelFa: 'انتقال',
         labelEn: 'Transfer',
         showInMenu: false,
         status: 'published',
         version: 1,
         draftRevision: 'legacy:1',
         widgets: []
      });

      const deletion = fixture.componentInstance.executeDelete();
      http
         .expectOne(
            req =>
               req.url === '/api/page-layout/portal/portal/pages/transfer' &&
               req.params.get('draftRevision') === 'legacy:1'
         )
         .flush(
            { code: 'page_used_in_action_bar' },
            { status: 400, statusText: 'Bad Request' }
         );
      await deletion;

      expect(fixture.componentInstance.errorKey()).toBe(
         'control.pages.error.used_in_action_bar'
      );
      http.verify();
   });
});
