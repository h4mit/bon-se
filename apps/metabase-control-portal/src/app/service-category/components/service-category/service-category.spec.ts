import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import {
   AdminControlService,
   ADMIN_CONTROL_API_BASE,
   ServiceCategoryDto
} from '@metabase-workspace/control/client';
import {
   LocalizationService,
   ToastService
} from '@metabase-workspace/meta/core';
import { of, Subject } from 'rxjs';
import { signal } from '@angular/core';
import { ServiceCategoryComponent } from './service-category';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import { ServiceCategoryStore } from '../../stores/service-category.store';

describe('ServiceCategoryComponent', () => {
   let fixture: ComponentFixture<ServiceCategoryComponent>;
   let component: ServiceCategoryComponent;
   let httpMock: HttpTestingController;
   let selectedPortalSignal: ReturnType<typeof signal<string | null>>;

   const adminMock = {
      listServiceCategories: vi.fn(() => of([])),
      createServiceCategory: vi.fn(() => of({ key: 'cat-1' })),
      updateServiceCategory: vi.fn(() => of({ key: 'cat-1' })),
      deleteServiceCategory: vi.fn(() => of({ ok: true }))
   } as unknown as AdminControlService;

   const toastMock = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn()
   };

   beforeEach(async () => {
      selectedPortalSignal = signal<string | null>(null);

      await TestBed.configureTestingModule({
         imports: [ServiceCategoryComponent],
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: ADMIN_CONTROL_API_BASE, useValue: '/api' },
            { provide: AdminControlService, useValue: adminMock },
            {
               provide: LocalizationService,
               useValue: { t: (k: string) => k }
            },
            { provide: ToastService, useValue: toastMock },
            {
               provide: ControlPortalSelectionService,
               useValue: { selectedPortalName: selectedPortalSignal }
            }
         ]
      }).compileComponents();

      httpMock = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(ServiceCategoryComponent);
      component = fixture.componentInstance;
   });

   afterEach(() => {
      httpMock.verify();
   });

   it('creates component', () => {
      expect(component).toBeTruthy();
   });

   it('loads only published pages when portal is selected', async () => {
      selectedPortalSignal.set('portal-test');
      TestBed.flushEffects();

      const req = httpMock.expectOne(
         '/api/page-layout/portal/portal-test/pages'
      );
      expect(req.request.method).toBe('GET');
      req.flush([
         {
            pageName: 'home',
            path: '/home',
            category: 'general',
            icon: 'HOME',
            order: 1,
            labelFa: 'خانه',
            labelEn: 'Home',
            widgets: [],
            status: 'published'
         },
         {
            pageName: 'draft-page',
            path: '/draft',
            category: 'general',
            icon: 'DRAFT',
            order: 2,
            labelFa: 'پیش‌نویس',
            labelEn: 'Draft',
            widgets: [],
            status: 'draft'
         },
         {
            pageName: 'legacy-page',
            path: '/legacy',
            category: 'general',
            icon: 'BOX',
            order: 3,
            labelFa: 'قدیمی',
            labelEn: 'Legacy',
            widgets: []
            // no status -> should be kept (!status || status === 'published')
         }
      ]);

      await fixture.whenStable();

      expect(component.availablePages().length).toBe(2);
      expect(component.availablePages().map(p => p.pageName)).toEqual([
         'home',
         'legacy-page'
      ]);
   });

   it('patches category form and marks it pristine', () => {
      const selectedCategory: ServiceCategoryDto = {
         portalName: 'portal-test',
         key: 'cat-1',
         labelFa: 'دسته‌بندی تست',
         labelEn: 'Test Category',
         icon: 'FOLDER',
         isActive: true,
         order: 10,
         services: [
            {
               key: 'srv-1',
               route: '/test',
               widgetId: '',
               widgetVersion: '',
               widgetBuildUrl: '',
               widgetElementTag: '',
               labelFa: 'سرویس',
               labelEn: 'Service',
               icon: 'BOX',
               order: 10,
               rolloutMode: 'stable',
               methods: ['GET'],
               queryParams: [],
               visibleRoles: [],
               visibleUsers: [],
               requiredPermissions: [],
               channels: [],
               isActive: true,
               isDisabled: true,
               isComingSoon: false
            }
         ]
      };

      const store = fixture.debugElement.injector.get(ServiceCategoryStore);
      TestBed.flushEffects();
      store.addCategory(selectedCategory);
      store.selectCategory('cat-1');

      TestBed.flushEffects();

      expect(component.categoryForm.pristine).toBe(true);
      expect(component.categoryForm.value.key).toBe('cat-1');
      expect(component.servicesFormArray.length).toBe(1);
      expect(component.servicesFormArray.at(0).value).toEqual(
         expect.objectContaining({
            isDisabled: true,
            isComingSoon: false
         })
      );
   });

   it('replaces an edited service and marks the category dirty', () => {
      component.addService({
         key: 'contacts',
         route: 'profile/contacts',
         widgetId: 'widget-profile-0.2.3',
         widgetVersion: '0.2.3',
         widgetBuildUrl: '',
         widgetElementTag: '',
         labelFa: 'مخاطبین',
         labelEn: 'Contacts',
         icon: 'BOX',
         order: 10,
         rolloutMode: 'stable',
         methods: ['GET'],
         queryParams: [],
         visibleRoles: [],
         visibleUsers: [],
         requiredPermissions: [],
         channels: [],
         isActive: true,
         isDisabled: false,
         isComingSoon: true
      });
      component.categoryForm.markAsPristine();

      component.updateService({
         ...component.servicesFormArray.at(0).getRawValue(),
         labelFa: 'دفترچه مخاطبین'
      });

      expect(component.servicesFormArray.at(0).value.labelFa).toBe(
         'دفترچه مخاطبین'
      );
      expect(component.servicesFormArray.at(0).value.isComingSoon).toBe(true);
      expect(component.categoryForm.dirty).toBe(true);
   });

   it('prevents concurrent saveCategory execution when saving is true', async () => {
      selectedPortalSignal.set('portal-test');
      component.categoryForm.patchValue({
         labelFa: 'تست',
         labelEn: 'Test'
      });

      const store = fixture.debugElement.injector.get(ServiceCategoryStore);
      store.saving.set(true);

      const spy = vi.spyOn(adminMock, 'updateServiceCategory');
      await component.saveCategory();

      expect(spy).not.toHaveBeenCalled();
      expect(store.saving()).toBe(true);
   });

   it('prevents concurrent confirmDelete execution when saving is true', async () => {
      selectedPortalSignal.set('portal-test');
      component.categoryToDelete.set('cat-1');

      const store = fixture.debugElement.injector.get(ServiceCategoryStore);
      store.saving.set(true);

      const spy = vi.spyOn(adminMock, 'deleteServiceCategory');
      await component.confirmDelete();

      expect(spy).not.toHaveBeenCalled();
      expect(store.saving()).toBe(true);
   });
   it('cancels the previous portal load and selects a category from the new portal', async () => {
      const first = new Subject<ServiceCategoryDto[]>();
      const second = new Subject<ServiceCategoryDto[]>();
      vi.spyOn(adminMock, 'listServiceCategories')
         .mockReturnValueOnce(first)
         .mockReturnValueOnce(second);
      selectedPortalSignal.set('first');
      TestBed.tick();
      const firstPages = httpMock.expectOne(
         '/api/page-layout/portal/first/pages'
      );
      firstPages.flush([]);
      selectedPortalSignal.set('second');
      TestBed.tick();
      httpMock.expectOne('/api/page-layout/portal/second/pages').flush([]);
      expect(first.observed).toBe(false);
      second.next([
         {
            portalName: 'second',
            key: 'new',
            labelFa: 'جدید',
            labelEn: 'New',
            icon: 'FOLDER',
            isActive: true,
            order: 1,
            services: []
         }
      ]);
      second.complete();
      await fixture.whenStable();
      expect(
         component.store.categories().map(category => category.key)
      ).toEqual(['new']);
      expect(component.store.selectedKey()).toBe('new');
   });
});
