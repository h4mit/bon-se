import {
   CONTROL_LOCALIZATION_MESSAGES,
   LOCALIZATION_MESSAGES,
   RuntimeConfigService,
   ToastService
} from '@bon3/core';
import {
   ComponentFixture,
   DeferBlockBehavior,
   DeferBlockState,
   TestBed
} from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { AdminControlService } from '@bon3/control-client';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import type {
   PageCatalogItem,
   PageLayout
} from '../../types/page-layout-builder.types';
import { provideHttpClient } from '@angular/common/http';
import { PageLayoutBuilder } from './page-layout-builder';
import { provideRouter } from '@angular/router';
import { PageLayoutBuilderApi } from '../../services/page-layout-builder.api';

const api = {
   portals: vi.fn(() => Promise.resolve([])),
   widgets: vi.fn(() => Promise.resolve([])),
   pages: vi.fn(() => of([] as PageCatalogItem[])),
   layout: vi.fn(() => of({ layout: 'mobile', sections: [] } as PageLayout)),
   uploadIcon: vi.fn(),
   save: vi.fn((_portalName: string, _pageName: string, _schema: PageLayout) =>
      Promise.resolve()
   )
};

describe('PageLayoutBuilder', () => {
   let fixture: ComponentFixture<PageLayoutBuilder>;
   const portal = signal('');
   const locale = signal<'fa' | 'en'>('fa');

   beforeEach(async () => {
      vi.clearAllMocks();
      api.layout
         .mockReset()
         .mockImplementation(() =>
            of({ layout: 'mobile', sections: [] } as PageLayout)
         );
      portal.set('');
      locale.set('fa');
      await TestBed.configureTestingModule({
         deferBlockBehavior: DeferBlockBehavior.Manual,
         imports: [PageLayoutBuilder],
         providers: [
            {
               // The deployment's runtime configuration (loaded at startup).
               provide: RuntimeConfigService,
               useValue: {
                  config: () => ({ tenantId: '', locale: locale() })
               }
            },
            provideHttpClient(),
            provideRouter([]),
            {
               provide: LOCALIZATION_MESSAGES,
               useValue: CONTROL_LOCALIZATION_MESSAGES
            },
            { provide: PageLayoutBuilderApi, useValue: api },
            {
               provide: AdminControlService,
               useValue: { listServiceCategories: () => of([]) }
            },
            {
               provide: ControlPortalSelectionService,
               useValue: {
                  selectedPortalName: portal,
                  selectedPortal: () => null,
                  setPortals: vi.fn()
               }
            }
         ]
      }).compileComponents();
      fixture = TestBed.createComponent(PageLayoutBuilder);
      await fixture.whenStable();
   });

   afterEach(() => {
      window.lottie = undefined;
      vi.unstubAllGlobals();
   });

   it('creates', () => {
      expect(fixture.componentInstance).toBeTruthy();
   });
   it('keeps page settings in the parent store after closing the drawer', async () => {
      fixture.componentInstance.openSettingsDrawer();
      await fixture.whenStable();
      const input = fixture.nativeElement.querySelector(
         'mcp-page-layout-settings input[formControlName="path"]'
      ) as HTMLInputElement;
      input.value = '/updated';
      input.dispatchEvent(new Event('input'));
      expect(fixture.componentInstance.form.controls.path.value).toBe(
         '/updated'
      );
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await fixture.whenStable();
      expect(
         fixture.nativeElement.querySelector('mcp-page-layout-settings')
      ).toBeNull();
      fixture.componentInstance.openSettingsDrawer();
      await fixture.whenStable();
      expect(
         (
            fixture.nativeElement.querySelector(
               'input[formControlName="path"]'
            ) as HTMLInputElement
         ).value
      ).toBe('/updated');
   });

   it('closes the widget picker on Escape without changing the layout', async () => {
      const layout = fixture.componentInstance.layout();
      fixture.componentInstance.openWidgetModal('section', 'slot');
      await fixture.whenStable();
      const backdrop = fixture.nativeElement.querySelector(
         '.modal-backdrop'
      ) as HTMLElement;
      backdrop.dispatchEvent(
         new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
      await fixture.whenStable();
      expect(fixture.componentInstance.modalTarget()).toBeNull();
      expect(fixture.componentInstance.layout()).toEqual(layout);
   });
   it('cancels the previous layout when switching portals', async () => {
      const first = new Subject<PageLayout>();
      const second = new Subject<PageLayout>();
      api.layout.mockReturnValueOnce(first).mockReturnValueOnce(second);
      portal.set('first');
      TestBed.tick();
      expect(first.observed).toBe(true);
      portal.set('second');
      TestBed.tick();
      expect(first.observed).toBe(false);
      second.next({
         layout: 'mobile',
         sections: [],
         backgroundColor: '#123456'
      });
      second.complete();
      await fixture.whenStable();
      expect(fixture.componentInstance.layout().backgroundColor).toBe(
         '#123456'
      );
   });

   it('clears the previous page when the next one fails to load', async () => {
      api.layout
         .mockReturnValueOnce(
            of({
               layout: 'mobile',
               sections: [],
               backgroundColor: '#123456'
            } as PageLayout)
         )
         .mockReturnValueOnce(throwError(() => new Error('unavailable')));
      portal.set('first');
      TestBed.tick();
      await fixture.whenStable();
      expect(fixture.componentInstance.layout().backgroundColor).toBe(
         '#123456'
      );

      fixture.componentInstance.editPage({
         pageName: 'other'
      } as Parameters<PageLayoutBuilder['editPage']>[0]);
      await fixture.whenStable();

      expect(fixture.componentInstance.layout().backgroundColor).not.toBe(
         '#123456'
      );
      expect(
         fixture.componentInstance.form.controls.schema.value
      ).not.toContain('#123456');
   });

   it('binds every settings section to the one page form', async () => {
      fixture.componentInstance.openSettingsDrawer();
      await fixture.whenStable();
      const drawer = fixture.nativeElement.querySelector(
         'mcp-page-layout-settings'
      ) as HTMLElement;
      const set = (selector: string, value: string) => {
         const field = drawer.querySelector(selector) as
            HTMLInputElement | HTMLSelectElement;
         field.value = value;
         field.dispatchEvent(
            new Event(field.tagName === 'SELECT' ? 'change' : 'input')
         );
      };

      set('mcp-page-info-section input[formControlName="category"]', 'cards');
      set('mcp-page-appearance-section input[formControlName="padding"]', '16');
      set('mcp-page-menu-section input[formControlName="labelFa"]', 'خانه');
      set(
         'mcp-page-access-section select[formControlName="kycVisibility"]',
         'all'
      );

      expect(fixture.componentInstance.form.getRawValue()).toMatchObject({
         category: 'cards',
         padding: '16',
         labelFa: 'خانه',
         kycVisibility: 'all'
      });
   });

   it('replaces an icon only after upload succeeds and removes its page reference', async () => {
      const store = fixture.componentInstance.store;
      store.form.controls.portalName.setValue('portal');
      store.form.controls.pageName.setValue('home');
      store.form.controls.icon.setValue('old-asset');
      store.iconPreviewUrl.set('/api/assets/old-asset');
      api.uploadIcon.mockResolvedValueOnce({ key: 'new-asset', url: '' });
      const input = document.createElement('input');
      const file = new File(['zip'], 'icon.lottie', {
         type: 'application/zip'
      });
      Object.defineProperty(input, 'files', { value: [file] });

      await store.uploadIcon({ target: input } as unknown as Event);
      expect(store.form.controls.icon.value).toBe('new-asset');
      expect(store.form.controls.iconType.value).toBe('lottie');
      expect(store.iconPreviewUrl()).toBe('/api/assets/new-asset');
      expect(input.value).toBe('');

      store.removeIcon();
      expect(store.form.controls.icon.value).toBe('PAGE');
      expect(store.form.controls.iconType.value).toBe('static');
      expect(store.iconPreviewUrl()).toBeNull();
      store.applyLayout({ layout: 'mobile', sections: [], icon: 'PAGE' });
      expect(store.iconPreviewUrl()).toBeNull();
   });

   it('saves a selected .lottie icon and restores its type and preview after reloading', async () => {
      portal.set('portal');
      TestBed.tick();
      await fixture.whenStable();
      const store = fixture.componentInstance.store;
      store.applyLayout({
         layout: 'mobile',
         sections: [],
         path: '/home',
         labelFa: 'خانه',
         labelEn: 'Home'
      });
      api.uploadIcon.mockResolvedValueOnce({
         key: 'page-icon-asset',
         url: '/api/assets/page-icon-asset'
      });
      const input = document.createElement('input');
      const file = new File(['zip'], 'home.lottie', {
         type: 'application/zip'
      });
      Object.defineProperty(input, 'files', { value: [file] });

      await store.uploadIcon({ target: input } as unknown as Event);
      expect(api.uploadIcon).toHaveBeenCalledWith('portal', 'dashboard', file);
      expect(store.form.controls.icon.value).toBe('page-icon-asset');
      expect(store.form.controls.iconType.value).toBe('lottie');

      await store.save();
      expect(api.save).toHaveBeenCalledOnce();
      const saved = api.save.mock.calls[0][2] as PageLayout;
      expect(api.save.mock.calls[0].slice(0, 2)).toEqual([
         'portal',
         'dashboard'
      ]);
      expect(saved).toMatchObject({
         icon: 'page-icon-asset',
         iconType: 'lottie'
      });

      store.applyLayout({ layout: 'mobile', sections: [] });
      api.layout.mockReturnValueOnce(of(saved));
      store.load();
      TestBed.tick();
      await fixture.whenStable();
      expect(store.form.controls.icon.value).toBe('page-icon-asset');
      expect(store.form.controls.iconType.value).toBe('lottie');
      expect(store.iconPreviewUrl()).toBe('/api/assets/page-icon-asset');
   });

   it('does not save or publish an icon whose preview failed until it is replaced', async () => {
      portal.set('portal');
      TestBed.tick();
      await fixture.whenStable();
      const store = fixture.componentInstance.store;
      const error = vi.spyOn(TestBed.inject(ToastService), 'error');
      store.applyLayout({
         layout: 'mobile',
         sections: [],
         path: '/home',
         labelFa: 'خانه',
         labelEn: 'Home'
      });
      api.save.mockClear();

      store.markIconPreviewFailed();
      await store.save();
      await store.publish();
      expect(api.save).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(2);

      store.removeIcon();
      await store.save();
      expect(api.save).toHaveBeenCalledOnce();
   });

   it('rejects invalid page-icon files without replacing the existing icon', async () => {
      const store = fixture.componentInstance.store;
      const toast = TestBed.inject(ToastService);
      const error = vi.spyOn(toast, 'error');
      store.form.controls.icon.setValue('existing-asset');
      store.form.controls.iconType.setValue('lottie');
      store.iconPreviewUrl.set('/api/assets/existing-asset');
      api.uploadIcon.mockClear();

      for (const file of [
         new File(['zip'], 'wrong.json', { type: 'application/zip' }),
         new File(['zip'], 'wrong.lottie', { type: 'application/json' })
      ]) {
         const input = document.createElement('input');
         Object.defineProperty(input, 'files', { value: [file] });
         await store.uploadIcon({ target: input } as unknown as Event);
      }

      expect(api.uploadIcon).not.toHaveBeenCalled();
      expect(store.form.controls.icon.value).toBe('existing-asset');
      expect(store.form.controls.iconType.value).toBe('lottie');
      expect(store.iconPreviewUrl()).toBe('/api/assets/existing-asset');
      expect(error).toHaveBeenCalledWith(
         'فرمت آیکون صفحه مجاز نیست. فایل تصویری یا .lottie معتبر انتخاب کنید.'
      );
   });

   it('shows page-icon guidance in Persian and English at runtime', async () => {
      fixture.componentInstance.openSettingsDrawer();
      await fixture.whenStable();
      const iconBox = () =>
         fixture.nativeElement.querySelector(
            'mcp-page-icon-upload-box'
         ) as HTMLElement;

      expect(iconBox().textContent).toContain('آپلود آیکون صفحه');
      expect(iconBox().textContent).toContain('SVG، PNG، WebP و .lottie');
      locale.set('en');
      await fixture.whenStable();
      expect(iconBox().textContent).toContain('Upload page icon');
      expect(iconBox().textContent).toContain(
         'Supported page icon formats: SVG, PNG, WebP, and .lottie'
      );
      expect(
         fixture.componentInstance.store.text(
            'control.layouts.page_icon_file_error'
         )
      ).toBe(
         'Unsupported page icon format. Choose a valid image or .lottie file.'
      );
   });

   it('renders .lottie page-strip icons with the animation preview', async () => {
      window.lottie = { loadAnimation: vi.fn() };
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
      api.pages.mockReturnValueOnce(
         of([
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
               widgets: [],
               sections: []
            }
         ])
      );
      portal.set('portal');
      TestBed.tick();
      await fixture.whenStable();
      const [iconPreview] = await fixture.getDeferBlocks();
      await iconPreview.render(DeferBlockState.Complete);

      const icon = fixture.nativeElement.querySelector(
         '.page-strip__icon'
      ) as HTMLElement;
      expect(icon.querySelector('mcp-page-icon-lottie-preview')).toBeTruthy();
      expect(icon.querySelector('img')).toBeNull();
   });
});
