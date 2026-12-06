import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   output,
   signal
} from '@angular/core';
import {
   NonNullableFormBuilder,
   ReactiveFormsModule,
   Validators
} from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import {
   AdminControlService,
   ServiceItemDto,
   WidgetReleaseItem
} from '@metabase-workspace/control/client';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { ToastService } from '@metabase-workspace/meta/core';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';
import { isSupportedImageAssetMetadata } from '@metabase-workspace/control/validators';
import { ImageUploadBox } from '../../../page-layout-builder/components/image-upload-box/image-upload-box';
import { PageLayoutBuilderApi } from '../../../page-layout-builder/services/page-layout-builder.api';

const FEATURE_ROUTE = /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)+$/i;
const SERVICE_ROUTE = /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i;
const ASSET_KEY =
   /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Component({
   selector: 'mcp-widget-feature-dialog',
   imports: [ReactiveFormsModule, BackdropClickDirective, ImageUploadBox],
   templateUrl: './widget-feature-dialog.html',
   styleUrl: './widget-feature-dialog.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class WidgetFeatureDialog {
   private readonly fb = inject(NonNullableFormBuilder);
   private readonly admin = inject(AdminControlService);
   private readonly pageApi = inject(PageLayoutBuilderApi);
   private readonly i18n = inject(LocalizationService);
   private readonly toast = inject(ToastService);
   private readonly editingService = signal<ServiceItemDto | null>(null);

   readonly open = signal(false);
   readonly portalName = input.required<string>();
   readonly nextOrder = input(10);
   readonly added = output<ServiceItemDto>();
   readonly updated = output<ServiceItemDto>();
   readonly uploadingIcon = signal(false);
   readonly iconPreviewUrl = signal<string | null>(null);
   readonly isEditing = computed(() => this.editingService() !== null);
   readonly releases = rxResource({
      stream: () =>
         this.admin
            .listWidgetReleases()
            .pipe(
               map(releases =>
                  releases
                     .filter(
                        release =>
                           release.status === 'active' &&
                           release.kind !== 'authentication'
                     )
                     .sort((left, right) =>
                        this.releaseLabel(left).localeCompare(
                           this.releaseLabel(right)
                        )
                     )
               )
            ),
      defaultValue: [] as WidgetReleaseItem[]
   });

   readonly form = this.fb.group({
      labelFa: ['', Validators.required],
      labelEn: ['', Validators.required],
      icon: ['BOX', Validators.required],
      route: [
         '',
         [
            Validators.required,
            control => {
               const pattern = this.editingService()
                  ? SERVICE_ROUTE
                  : FEATURE_ROUTE;
               return pattern.test(control.value as string)
                  ? null
                  : { route: true };
            }
         ]
      ],
      releaseIndex: [-1]
   });

   text(key: string): string {
      return this.i18n.t(key);
   }

   releaseLabel(release: WidgetReleaseItem): string {
      return `${release.displayName || release.widgetId} — ${release.version}`;
   }

   openForAdd(): void {
      this.resetForm();
      this.open.set(true);
   }

   edit(service: ServiceItemDto): void {
      this.editingService.set(service);
      const releaseIndex = this.releases
         .value()
         .findIndex(
            release =>
               release.widgetId === service.widgetId &&
               release.version === service.widgetVersion
         );
      this.form.reset({
         labelFa: service.labelFa,
         labelEn: service.labelEn,
         icon: service.icon || 'BOX',
         route: service.route.replace(/^\/+|\/+$/g, ''),
         releaseIndex
      });
      this.form.controls.route.updateValueAndValidity();
      this.iconPreviewUrl.set(this.assetPreviewUrl(service.icon));
      this.open.set(true);
   }

   close(): void {
      this.resetForm();
      this.open.set(false);
   }

   private resetForm(): void {
      this.editingService.set(null);
      this.form.reset({
         labelFa: '',
         labelEn: '',
         icon: 'BOX',
         route: '',
         releaseIndex: -1
      });
      this.form.controls.route.updateValueAndValidity();
      this.iconPreviewUrl.set(null);
   }

   async uploadIcon(event: Event): Promise<void> {
      const fileInput = event.target as HTMLInputElement;
      const file = fileInput.files?.[0];
      const parentPage = this.form.controls.route.value.split('/')[0];
      if (file && !this.uploadingIcon()) {
         if (!parentPage) {
            this.toast.error(
               this.text('control.services.category.feature_route_error')
            );
            fileInput.value = '';
         } else if (isSupportedImageAssetMetadata(file.name, file.type)) {
            this.uploadingIcon.set(true);
            try {
               const result = await this.pageApi.uploadIcon(
                  this.portalName(),
                  parentPage,
                  file
               );
               this.form.controls.icon.setValue(result.key);
               this.iconPreviewUrl.set(result.url);
               this.toast.success(this.text('control.layouts.icon_success'));
            } catch {
               this.toast.error(this.text('control.layouts.icon_failed'));
            } finally {
               this.uploadingIcon.set(false);
               fileInput.value = '';
            }
         } else {
            this.toast.error(this.text('control.layouts.page_icon_file_error'));
            fileInput.value = '';
         }
      }
   }

   removeIcon(): void {
      this.form.controls.icon.setValue('BOX');
      this.iconPreviewUrl.set(null);
   }

   save(): void {
      this.form.markAllAsTouched();
      const value = this.form.getRawValue();
      const release = this.releases.value()[value.releaseIndex];
      const existing = this.editingService();
      if (this.form.valid && (release || existing)) {
         const route = value.route.replace(/^\/+|\/+$/g, '');
         const service: ServiceItemDto = {
            ...existing,
            key: existing?.key ?? crypto.randomUUID(),
            route,
            widgetId: release?.widgetId ?? existing?.widgetId ?? '',
            labelFa: value.labelFa.trim(),
            labelEn: value.labelEn.trim(),
            icon: value.icon.trim(),
            rolloutMode: existing?.rolloutMode ?? 'stable',
            widgetVersion: release?.version ?? existing?.widgetVersion ?? '',
            widgetBuildUrl: existing?.widgetBuildUrl ?? '',
            widgetElementTag: existing?.widgetElementTag ?? '',
            methods: existing?.methods ?? ['GET'],
            queryParams: existing?.queryParams ?? [],
            visibleRoles: existing?.visibleRoles ?? [],
            visibleUsers: existing?.visibleUsers ?? [],
            requiredPermissions: existing?.requiredPermissions ?? [],
            channels: existing?.channels ?? [],
            isActive: existing?.isActive ?? true,
            isDisabled: existing?.isDisabled ?? false,
            isComingSoon: existing?.isComingSoon ?? false,
            order: existing?.order ?? this.nextOrder()
         };
         if (existing) {
            this.updated.emit(service);
         } else {
            this.added.emit(service);
         }
         this.close();
      }
   }

   canSave(): boolean {
      return (
         this.form.valid &&
         !this.releases.isLoading() &&
         (this.isEditing() || this.form.controls.releaseIndex.value >= 0)
      );
   }

   private assetPreviewUrl(icon: string): string | null {
      if (icon.startsWith('/api/assets/')) return icon;
      return ASSET_KEY.test(icon)
         ? `/api/assets/${encodeURIComponent(icon)}`
         : null;
   }
}
