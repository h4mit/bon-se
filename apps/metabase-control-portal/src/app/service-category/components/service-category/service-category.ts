import type { PageItem } from '../../types/service-category.types';
import {
   Component,
   ChangeDetectionStrategy,
   ChangeDetectorRef,
   computed,
   CUSTOM_ELEMENTS_SCHEMA,
   effect,
   inject,
   signal,
   untracked,
   ElementRef,
   viewChild
} from '@angular/core';
import {
   FormArray,
   FormBuilder,
   FormGroup,
   ReactiveFormsModule,
   Validators
} from '@angular/forms';
import {
   LocalizationService,
   ToastService
} from '@metabase-workspace/meta/core';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import {
   AdminControlService,
   ServiceCategoryDto,
   ServiceItemDto,
   ADMIN_CONTROL_API_BASE
} from '@metabase-workspace/control/client';
import { ServiceCategoryStore } from '../../stores/service-category.store';
import { firstValueFrom, map } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { PageAssignModalComponent } from '../page-assign-modal/page-assign-modal';
import { WidgetFeatureDialog } from '../widget-feature-dialog/widget-feature-dialog';

@Component({
   selector: 'mcp-service-category',
   standalone: true,
   imports: [
      ReactiveFormsModule,
      PageAssignModalComponent,
      WidgetFeatureDialog
   ],
   templateUrl: './service-category.html',
   styleUrl: './service-category.scss',
   providers: [ServiceCategoryStore],
   changeDetection: ChangeDetectionStrategy.OnPush,
   schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class ServiceCategoryComponent {
   private readonly fb = inject(FormBuilder);
   private readonly admin = inject(AdminControlService);
   readonly i18n = inject(LocalizationService);
   private readonly cdr = inject(ChangeDetectorRef);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   readonly store = inject(ServiceCategoryStore);
   private readonly toast = inject(ToastService);
   private readonly http = inject(HttpClient);
   private readonly apiBase = inject(ADMIN_CONTROL_API_BASE);

   readonly pageAssignModalOpen = signal(false);
   readonly activePortalName = this.portalSelection.selectedPortalName;
   readonly isNewCategory = signal(false);
   /** Published pages of the selected portal a menu item can link to. */
   private readonly pagesResource = rxResource({
      params: () => this.activePortalName() || undefined,
      stream: ({ params }) =>
         this.http
            .get<PageItem[] | { data?: PageItem[] }>(
               `${this.apiBase}/page-layout/portal/${encodeURIComponent(params)}/pages`,
               { withCredentials: true }
            )
            .pipe(
               map(response =>
                  (Array.isArray(response)
                     ? response
                     : (response.data ?? [])
                  ).filter(page => !page.status || page.status === 'published')
               )
            ),
      defaultValue: [] as PageItem[]
   });
   readonly availablePages = computed(() =>
      this.pagesResource.hasValue() ? this.pagesResource.value() : []
   );

   readonly categoryToDelete = signal<string | null>(null);
   readonly deleteConfirmDialog = viewChild<ElementRef<HTMLDialogElement>>(
      'deleteConfirmDialog'
   );

   categoryForm = this.fb.group({
      key: [''],
      labelFa: ['', Validators.required],
      labelEn: ['', Validators.required],
      icon: ['FOLDER'],
      isActive: [true],
      order: [100],
      services: this.fb.array([])
   });

   constructor() {
      effect(() => {
         this.activePortalName();
         untracked(() => this.isNewCategory.set(false));
      });

      effect(() => {
         const selected = this.store.selectedCategory();
         if (selected) {
            untracked(() => {
               this.patchCategoryForm(selected);
            });
         }
      });
   }

   private patchCategoryForm(selected: ServiceCategoryDto): void {
      this.isNewCategory.set(false);
      this.categoryForm.patchValue({
         key: selected.key,
         labelFa: selected.labelFa,
         labelEn: selected.labelEn,
         icon: selected.icon,
         isActive: selected.isActive,
         order: selected.order
      });
      this.servicesFormArray.clear();
      selected.services.forEach(srv => {
         this.servicesFormArray.push(this.createServiceFormGroup(srv));
      });
      this.categoryForm.markAsPristine();
   }

   get servicesFormArray() {
      return this.categoryForm.get('services') as FormArray;
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   createNewCategory() {
      if (!this.store.loading() && !this.store.saving()) {
         this.store.selectCategory(null);
         this.isNewCategory.set(true);
         this.categoryForm.reset({
            key: '',
            labelFa: '',
            labelEn: '',
            icon: 'FOLDER',
            isActive: true,
            order: 100
         });
         this.servicesFormArray.clear();
      }
   }

   createServiceFormGroup(srv?: ServiceItemDto): FormGroup {
      return this.fb.group({
         key: [srv?.key || '', Validators.required],
         route: [srv?.route || '', Validators.required],
         widgetId: [srv?.widgetId || ''],
         widgetElementTag: [srv?.widgetElementTag || ''],
         widgetVersion: [srv?.widgetVersion || ''],
         labelFa: [srv?.labelFa || '', Validators.required],
         labelEn: [srv?.labelEn || '', Validators.required],
         icon: [srv?.icon || 'BOX'],
         order: [srv?.order || 100],
         rolloutMode: [srv?.rolloutMode || 'stable'],
         methods: [srv?.methods || ['GET']],
         queryParams: [srv?.queryParams || []],
         visibleRoles: [srv?.visibleRoles || []],
         visibleUsers: [srv?.visibleUsers || []],
         requiredPermissions: [srv?.requiredPermissions || []],
         channels: [srv?.channels || []],
         isActive: [srv?.isActive ?? true],
         isDisabled: [srv?.isDisabled ?? false],
         isComingSoon: [srv?.isComingSoon ?? false]
      });
   }

   addSelectedPage(path: string) {
      if (path) {
         const page = this.availablePages().find(
            p => p.path === path || p.pageName === path
         );
         if (page) {
            this.addService(page);
         }
      }
   }

   currentSelectedPagePaths(): string[] {
      return this.servicesFormArray.controls.map(c => c.value.route);
   }

   openPageAssignModal() {
      this.pageAssignModalOpen.set(true);
   }

   closePageAssignModal() {
      this.pageAssignModalOpen.set(false);
   }

   savePageAssignments(paths: string[]) {
      for (let i = this.servicesFormArray.length - 1; i >= 0; i--) {
         const route = this.servicesFormArray.at(i).value.route;
         if (!paths.includes(route)) {
            this.servicesFormArray.removeAt(i);
         }
      }
      for (const path of paths) {
         const exists = this.servicesFormArray.controls.some(
            c => c.value.route === path
         );
         if (!exists) {
            const page = this.availablePages().find(
               p => p.path === path || p.pageName === path
            );
            if (page) {
               this.addService(page);
            }
         }
      }

      this.servicesFormArray.markAsDirty();
      this.categoryForm.markAsDirty();
      this.closePageAssignModal();
      this.cdr.markForCheck();
   }

   addService(page: PageItem | ServiceItemDto) {
      const srv: ServiceItemDto =
         'methods' in page
            ? page
            : {
                 key: page.path || page.pageName,
                 route: page.path || page.pageName,
                 widgetId: page.widgets?.[0] || '',
                 labelFa: page.labelFa || page.pageName,
                 labelEn: page.labelEn || page.pageName,
                 icon: page.icon || 'BOX',
                 rolloutMode: 'stable',
                 widgetVersion: '',
                 widgetBuildUrl: '',
                 widgetElementTag: '',
                 methods: ['GET'],
                 queryParams: [],
                 visibleRoles: [],
                 visibleUsers: [],
                 requiredPermissions: [],
                 channels: [],
                 isActive: true,
                 isDisabled: false,
                 isComingSoon: false,
                 order: this.servicesFormArray.length * 10 + 10
              };
      this.servicesFormArray.push(this.createServiceFormGroup(srv));
   }

   removeService(index: number) {
      this.servicesFormArray.removeAt(index);
      this.servicesFormArray.markAsDirty();
   }

   updateService(service: ServiceItemDto): void {
      const index = this.servicesFormArray.controls.findIndex(
         control => control.value.key === service.key
      );
      if (index >= 0) {
         this.servicesFormArray.setControl(
            index,
            this.createServiceFormGroup(service)
         );
         this.servicesFormArray.markAsDirty();
         this.categoryForm.markAsDirty();
      }
   }

   draggedServiceIndex: number | null = null;

   onServiceDragStart(event: DragEvent, index: number) {
      this.draggedServiceIndex = index;
      if (event.dataTransfer) {
         event.dataTransfer.effectAllowed = 'move';
         event.dataTransfer.setData('text/plain', index.toString());

         const target = event.target as HTMLElement;
         setTimeout(() => target.classList.add('dragging'), 0);
      }
   }

   onServiceDragOver(event: DragEvent) {
      event.preventDefault();
      if (event.dataTransfer) {
         event.dataTransfer.dropEffect = 'move';
      }
   }

   onServiceDrop(event: DragEvent, dropIndex: number) {
      event.preventDefault();

      const draggedIndex = this.draggedServiceIndex;
      this.draggedServiceIndex = null;

      if (draggedIndex !== null && draggedIndex !== dropIndex) {
         const draggedControl = this.servicesFormArray.at(draggedIndex);
         this.servicesFormArray.removeAt(draggedIndex);
         this.servicesFormArray.insert(dropIndex, draggedControl);

         this.servicesFormArray.controls.forEach((ctrl, i) => {
            ctrl.patchValue({ order: (i + 1) * 10 });
         });

         this.servicesFormArray.markAsDirty();
         this.categoryForm.markAsDirty();
         this.cdr.markForCheck();
      }
   }

   onServiceDragEnd(event: DragEvent) {
      this.draggedServiceIndex = null;
      const target = event.target as HTMLElement;
      target.classList.remove('dragging');
   }

   async saveCategory() {
      if (!this.store.saving()) {
         if (!this.categoryForm.invalid) {
            const portalName = this.activePortalName();
            if (portalName) {
               this.store.saving.set(true);
               const payload = {
                  portalName,
                  ...this.categoryForm.value,
                  services: this.categoryForm.value.services
               } as ServiceCategoryDto;

               try {
                  if (this.isNewCategory()) {
                     if (!payload.key) {
                        payload.key = window.crypto.randomUUID();
                     }
                     await firstValueFrom(
                        this.admin.createServiceCategory(portalName, payload)
                     );
                     if (portalName === this.activePortalName()) {
                        this.store.addCategory(payload);
                        this.isNewCategory.set(false);
                     }
                  } else {
                     await firstValueFrom(
                        this.admin.updateServiceCategory(
                           portalName,
                           payload.key,
                           payload
                        )
                     );
                     if (portalName === this.activePortalName()) {
                        this.store.updateCategoryInState(payload);
                     }
                  }
                  if (portalName === this.activePortalName()) {
                     this.toast.success(
                        this.text('control.services.category.save_success')
                     );
                  }
               } catch (err) {
                  console.error('Error saving category', err);
                  this.toast.error(
                     this.text('control.services.category.save_error')
                  );
               } finally {
                  this.store.saving.set(false);
               }
            }
         }
      }
   }

   deleteCategory(key: string) {
      this.categoryToDelete.set(key);
      this.deleteConfirmDialog()?.nativeElement.showModal();
   }

   closeDeleteConfirm() {
      this.categoryToDelete.set(null);
      this.deleteConfirmDialog()?.nativeElement.close();
   }

   async confirmDelete() {
      if (!this.store.saving()) {
         const key = this.categoryToDelete();
         const portalName = this.activePortalName();

         if (!key || !portalName) {
            this.closeDeleteConfirm();
         } else {
            this.store.saving.set(true);
            try {
               await firstValueFrom(
                  this.admin.deleteServiceCategory(portalName, key)
               );
               if (portalName === this.activePortalName()) {
                  this.store.removeCategoryFromState(key);
                  this.toast.success(
                     this.text('control.services.category.delete_success')
                  );
               }
            } catch (err) {
               console.error('Error deleting category', err);
               this.toast.error(
                  this.text('control.services.category.delete_error')
               );
            } finally {
               this.store.saving.set(false);
               this.closeDeleteConfirm();
            }
         }
      }
   }
}
