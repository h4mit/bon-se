import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   OnInit,
   signal
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
   NonNullableFormBuilder,
   ReactiveFormsModule,
   Validators
} from '@angular/forms';
import {
   AdminControlService,
   AdminServicesService
} from '@metabase-workspace/control/client';
import {
   type AdminService,
   type AdminServiceUpdate,
   SERVICE_KEY_PATTERN,
   SERVICE_METHODS,
   type ServiceMethod
} from '@metabase-workspace/control/contracts';
import {
   LocalizationService,
   resolveApiErrorMessage,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';
import { WidgetAssignModal } from '../widget-assign-modal/widget-assign-modal';
import type { AvailableWidgetItem } from '../../types/widget-assign-modal.types';
import { ServiceFormModal } from '../service-form-modal/service-form-modal';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';

const TARGET_URL_PATTERN = /^https?:\/\/[^\s/?#]+\S*$/i;

@Component({
   selector: 'mcp-services-registry',
   imports: [
      BackdropClickDirective,
      ReactiveFormsModule,
      WidgetAssignModal,
      ServiceFormModal
   ],
   templateUrl: './services-registry.html',
   styleUrl: './services-registry.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServicesRegistry implements OnInit {
   private readonly api = inject(AdminControlService);
   private readonly services = inject(AdminServicesService);
   private readonly fb = inject(NonNullableFormBuilder);
   private readonly i18n = inject(LocalizationService);
   private readonly runtime = inject(RuntimeConfigService);

   readonly loading = signal(false);
   readonly saving = signal(false);
   readonly loadErrorText = signal<string | null>(null);
   readonly formErrorText = signal<string | null>(null);
   readonly search = signal('');
   readonly modalOpen = signal(false);
   readonly editingItem = signal<AdminService | null>(null);
   readonly deleteModalOpen = signal(false);
   readonly deletingItem = signal<AdminService | null>(null);
   readonly deleting = signal(false);
   readonly deleteErrorText = signal<string | null>(null);
   readonly assignModalOpen = signal(false);
   readonly assigningItem = signal<AdminService | null>(null);
   readonly selectedWidgetIds = signal<string[]>([]);
   readonly savingAssignments = signal(false);
   readonly availableWidgets = signal<AvailableWidgetItem[]>([]);
   readonly loadingWidgets = signal(false);
   readonly togglingKey = signal<string | null>(null);

   readonly items = signal<AdminService[]>([]);
   readonly filteredItems = computed(() => {
      const q = this.search().trim().toLowerCase();
      if (!q) return this.items();
      return this.items().filter(item =>
         `${item.key} ${item.microserviceKey} ${item.labelFa} ${item.labelEn}`
            .toLowerCase()
            .includes(q)
      );
   });

   readonly form = this.fb.group({
      key: ['', [Validators.required, Validators.pattern(SERVICE_KEY_PATTERN)]],
      labelFa: ['', [Validators.required]],
      labelEn: ['', [Validators.required]],
      url: ['', [Validators.required, Validators.pattern(TARGET_URL_PATTERN)]],
      port: [null as number | null, [Validators.min(1), Validators.max(65535)]],
      methods: ['', [Validators.required]],
      descriptionFa: [''],
      descriptionEn: [''],
      refreshesSession: [false]
   });

   ngOnInit(): void {
      void this.load();
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   isActive(item: AdminService): boolean {
      return item.status === 'active';
   }

   setSearch(value: string): void {
      this.search.set(value);
   }

   async load(): Promise<void> {
      this.loading.set(true);
      this.loadErrorText.set(null);
      try {
         this.items.set(await firstValueFrom(this.services.list()));
      } catch (error) {
         this.loadErrorText.set(this.failure(error));
      } finally {
         this.loading.set(false);
      }
   }

   openCreateModal(): void {
      this.reset();
      this.modalOpen.set(true);
   }

   startEdit(item: AdminService): void {
      this.editingItem.set(item);
      this.formErrorText.set(null);
      this.form.enable();
      this.form.setValue({
         key: item.key,
         labelFa: item.labelFa,
         labelEn: item.labelEn,
         url: item.url,
         port: item.port ?? null,
         methods: item.methods.join(','),
         descriptionFa: item.descriptionFa,
         descriptionEn: item.descriptionEn,
         refreshesSession: item.refreshesSession
      });
      this.form.controls.key.disable();
      this.modalOpen.set(true);
   }

   closeModal(): void {
      this.modalOpen.set(false);
      this.reset();
   }

   reset(): void {
      this.editingItem.set(null);
      this.formErrorText.set(null);
      this.form.enable();
      this.form.reset();
   }

   async submit(): Promise<void> {
      if (!this.form.invalid) {
         const methods = this.readMethods();
         if (!methods) {
            this.formErrorText.set(
               this.text('control.services.methods_invalid')
            );
         } else {
            this.saving.set(true);
            this.formErrorText.set(null);
            const value = this.form.getRawValue();
            const editing = this.editingItem();
            try {
               const saved = editing
                  ? await firstValueFrom(
                       this.services.update(editing.key, this.changes(methods))
                    )
                  : await firstValueFrom(
                       this.services.create({
                          key: value.key.trim(),
                          url: value.url.trim(),
                          ...(value.port === null ? {} : { port: value.port }),
                          methods,
                          labelFa: value.labelFa.trim(),
                          labelEn: value.labelEn.trim(),
                          descriptionFa: value.descriptionFa.trim(),
                          descriptionEn: value.descriptionEn.trim(),
                          refreshesSession: value.refreshesSession
                       })
                    );
               this.replace(saved);
               this.closeModal();
            } catch (error) {
               this.formErrorText.set(this.failure(error));
            } finally {
               this.saving.set(false);
            }
         }
      }
   }

   async toggleActive(item: AdminService): Promise<void> {
      this.togglingKey.set(item.key);
      try {
         this.replace(
            await firstValueFrom(
               this.services.setStatus(
                  item.key,
                  this.isActive(item) ? 'paused' : 'active'
               )
            )
         );
      } catch {
         // The error interceptor already shows the server message.
      } finally {
         this.togglingKey.set(null);
      }
   }

   openDeleteModal(item: AdminService): void {
      this.deletingItem.set(item);
      this.deleteErrorText.set(null);
      this.deleteModalOpen.set(true);
   }

   closeDeleteModal(): void {
      this.deleteModalOpen.set(false);
      this.deletingItem.set(null);
      this.deleteErrorText.set(null);
   }

   async remove(item: AdminService): Promise<void> {
      if (item.ownerWidgetIds.length <= 0) {
         this.deleting.set(true);
         this.deleteErrorText.set(null);
         try {
            await firstValueFrom(this.services.remove(item.key));
            this.items.update(items =>
               items.filter(current => current.key !== item.key)
            );
            this.closeDeleteModal();
         } catch (error) {
            this.deleteErrorText.set(this.failure(error));
         } finally {
            this.deleting.set(false);
         }
      }
   }

   openWidgetAssignModal(item: AdminService): void {
      this.assigningItem.set(item);
      this.selectedWidgetIds.set([...item.ownerWidgetIds]);
      this.assignModalOpen.set(true);
      void this.loadWidgets();
   }

   closeWidgetAssignModal(): void {
      this.assignModalOpen.set(false);
      this.assigningItem.set(null);
      this.selectedWidgetIds.set([]);
   }

   toggleWidgetSelection(widgetId: string, checked: boolean): void {
      const current = this.selectedWidgetIds();
      if (checked) {
         if (!current.includes(widgetId)) {
            this.selectedWidgetIds.set([...current, widgetId]);
         }
      } else {
         this.selectedWidgetIds.set(current.filter(id => id !== widgetId));
      }
   }

   /** Widgets whose releases declare the service, plus current owners. */
   async loadWidgets(): Promise<void> {
      const service = this.assigningItem();
      if (!service) {
         this.availableWidgets.set([]);
      } else {
         this.loadingWidgets.set(true);
         try {
            const releases = await firstValueFrom(
               this.api.listWidgetReleases()
            );
            const widgets = new Map<string, AvailableWidgetItem>();
            for (const release of releases) {
               if (!release.widgetId || release.status === 'archived') continue;
               const declared =
                  release.serviceKeys?.includes(service.key) ?? false;
               const assigned = service.ownerWidgetIds.includes(
                  release.widgetId
               );
               if ((declared || assigned) && !widgets.has(release.widgetId)) {
                  widgets.set(release.widgetId, {
                     widgetId: release.widgetId,
                     displayName: release.displayName || release.widgetId,
                     version: release.version
                  });
               }
            }
            this.availableWidgets.set([...widgets.values()]);
         } catch {
            this.availableWidgets.set([]);
         } finally {
            this.loadingWidgets.set(false);
         }
      }
   }

   async saveWidgetAssignments(
      selectedIds: string[] = this.selectedWidgetIds()
   ): Promise<void> {
      const item = this.assigningItem();
      if (item) {
         this.savingAssignments.set(true);
         try {
            this.replace(
               await firstValueFrom(
                  this.services.setWidgets(item.key, selectedIds)
               )
            );
            this.closeWidgetAssignModal();
         } catch {
            // The error interceptor already shows the server message.
         } finally {
            this.savingAssignments.set(false);
         }
      }
   }

   private changes(methods: ServiceMethod[]): AdminServiceUpdate {
      const value = this.form.getRawValue();
      return {
         url: value.url.trim(),
         port: value.port,
         methods,
         labelFa: value.labelFa.trim(),
         labelEn: value.labelEn.trim(),
         descriptionFa: value.descriptionFa.trim(),
         descriptionEn: value.descriptionEn.trim(),
         refreshesSession: value.refreshesSession
      };
   }

   /** Parses `GET, post` into unique methods; null when one is unknown. */
   private readMethods(): ServiceMethod[] | null {
      const methods = [
         ...new Set(
            this.form.controls.methods.value
               .split(',')
               .map(method => method.trim().toUpperCase())
               .filter(Boolean)
         )
      ];
      const valid = methods.every(method =>
         (SERVICE_METHODS as readonly string[]).includes(method)
      );
      return valid && methods.length > 0 ? (methods as ServiceMethod[]) : null;
   }

   private replace(service: AdminService): void {
      this.items.update(items => {
         const index = items.findIndex(item => item.key === service.key);
         if (index === -1) return [...items, service];
         return items.map(item => (item.key === service.key ? service : item));
      });
   }

   private failure(error: unknown): string {
      const message =
         error instanceof HttpErrorResponse
            ? resolveApiErrorMessage(error.error, this.runtime.config().locale)
            : null;
      return message ?? this.text('error.unexpected');
   }
}
