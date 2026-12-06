import { supportsWidgetReleaseRuntime } from '@bon3/control-contracts';
import type { WidgetReleaseMetadata } from '../../types/widget-release-form.types';
import {
   Component,
   computed,
   ElementRef,
   inject,
   signal,
   viewChild,
   ChangeDetectionStrategy
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
   LocalizationService,
   resolveApiErrorMessage,
   RuntimeConfigService
} from '@bon3/core';
import {
   AdminControlService,
   AdminServicesService,
   WidgetReleaseItem
} from '@bon3/control-client';
import { firstValueFrom } from 'rxjs';
import { MultiSelect } from '../../../shared/components/multi-select/multi-select';
import type { MultiSelectOption } from '../../../shared/types/multi-select.types';

@Component({
   selector: 'mcp-widget-release-form',
   imports: [ReactiveFormsModule, MultiSelect],
   templateUrl: './widget-release-form.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './widget-release-form.scss'
})
export class WidgetReleaseForm {
   private readonly admin = inject(AdminControlService);
   private readonly i18n = inject(LocalizationService);
   private readonly fb = inject(FormBuilder);
   private readonly router = inject(Router);
   private readonly runtime = inject(RuntimeConfigService);

   /** Services in the registry, for the "services it calls" selection. */
   private readonly serviceRegistry = inject(AdminServicesService);
   protected readonly services = rxResource({
      stream: () => this.serviceRegistry.list()
   });
   readonly servicesLoading = this.services.isLoading;
   readonly serviceOptions = computed<MultiSelectOption[]>(() =>
      (this.services.hasValue() ? this.services.value() : []).map(service => ({
         value: service.key,
         label:
            this.runtime.config().locale === 'en'
               ? service.labelEn || service.labelFa || service.key
               : service.labelFa || service.labelEn || service.key,
         hint:
            service.status === 'active'
               ? service.key
               : `${service.key} · ${this.text('control.services.status_paused')}`
      }))
   );

   constructor() {
      const state = window.history.state as { item?: WidgetReleaseItem };
      if (state && state.item) {
         this.applyItem(state.item);
      }
   }

   readonly saving = signal(false);
   readonly errorMessage = signal<string | null>(null);
   readonly isEditMode = signal(false);
   readonly alertDialog =
      viewChild<ElementRef<HTMLDialogElement>>('alertDialog');
   private originalWidgetId: string | null = null;

   readonly form = this.fb.nonNullable.group({
      widgetId: ['widget.quick_stats', [Validators.required]],
      version: ['1.0.0', [Validators.required]],
      kind: ['content' as 'content' | 'authentication', [Validators.required]],
      displayName: ['Quick Stats', [Validators.required]],
      logoUrl: [''],
      elementTag: ['b3w-quick-stats', [Validators.required]],
      buildUrl: ['https://widgets.example.com/quick-stats/1.0.0/index.js'],
      integrity: [''],
      artifactKey: [''],
      buildUrlFa: [''],
      integrityFa: [''],
      artifactKeyFa: [''],
      metadataUrl: [''],
      metadataIntegrity: [''],
      metadataArtifactKey: [''],
      channel: ['stable', [Validators.required]],
      status: ['active', [Validators.required]],
      rolloutPercent: [
         100,
         [Validators.required, Validators.min(0), Validators.max(100)]
      ],
      serviceKeys: [[] as string[]],
      config: ['{}']
   });

   text(key: string): string {
      return this.i18n.t(key);
   }

   cancel(): void {
      void this.router.navigate(['/services/releases']);
   }

   private showAlert(msg: string): void {
      this.errorMessage.set(msg);
      this.alertDialog()?.nativeElement.showModal();
   }

   closeAlert(): void {
      this.errorMessage.set(null);
      this.alertDialog()?.nativeElement.close();
   }

   async uploadFarsiArtifact(event: Event): Promise<void> {
      const file = (event.target as HTMLInputElement | null)?.files?.[0];
      if (file) {
         this.saving.set(true);
         try {
            const widgetId = this.form.controls.widgetId.value;
            const version = this.form.controls.version.value;
            const kind = this.form.controls.kind.value;
            const uploaded = await firstValueFrom(
               this.admin.uploadWidgetArtifact(widgetId, version, file, kind)
            );
            this.form.controls.buildUrlFa.setValue(uploaded.buildUrl);
            this.form.controls.integrityFa.setValue(uploaded.integrity);
            this.form.controls.artifactKeyFa.setValue(uploaded.artifactKey);
         } catch (error) {
            // e.g. service_contract_not_found for a service removed meanwhile.
            this.showAlert(
               (error instanceof HttpErrorResponse
                  ? resolveApiErrorMessage(
                       error.error,
                       this.runtime.config().locale
                    )
                  : null) ?? this.text('error.unexpected')
            );
         } finally {
            this.saving.set(false);
         }
      }
   }

   async uploadArtifact(event: Event): Promise<void> {
      const file = (event.target as HTMLInputElement | null)?.files?.[0];
      if (file) {
         this.saving.set(true);
         try {
            const widgetId = this.form.controls.widgetId.value;
            const version = this.form.controls.version.value;
            const kind = this.form.controls.kind.value;
            const uploaded = await firstValueFrom(
               this.admin.uploadWidgetArtifact(widgetId, version, file, kind)
            );
            this.form.controls.buildUrl.setValue(uploaded.buildUrl);
            this.form.controls.integrity.setValue(uploaded.integrity);
            if (this.shouldUseUploadedTag(widgetId, uploaded.elementTag)) {
               this.form.controls.elementTag.setValue(uploaded.elementTag);
            }
            this.form.controls.artifactKey.setValue(uploaded.artifactKey);
         } catch (error) {
            // e.g. service_contract_not_found for a service removed meanwhile.
            this.showAlert(
               (error instanceof HttpErrorResponse
                  ? resolveApiErrorMessage(
                       error.error,
                       this.runtime.config().locale
                    )
                  : null) ?? this.text('error.unexpected')
            );
         } finally {
            this.saving.set(false);
         }
      }
   }

   async importReleaseMetadata(event: Event): Promise<void> {
      const file = (event.target as HTMLInputElement | null)?.files?.[0];
      if (file) {
         this.saving.set(true);
         try {
            const metadata = this.parseReleaseMetadata(await file.text());
            this.applyReleaseMetadata(metadata);

            const widgetId = this.form.controls.widgetId.value;
            const version = this.form.controls.version.value;
            const kind = this.form.controls.kind.value;
            const uploaded = await firstValueFrom(
               this.admin.uploadWidgetArtifact(widgetId, version, file, kind)
            );
            this.form.controls.metadataUrl.setValue(uploaded.buildUrl);
            this.form.controls.metadataIntegrity.setValue(uploaded.integrity);
            this.form.controls.metadataArtifactKey.setValue(
               uploaded.artifactKey
            );
         } catch {
            this.showAlert(
               this.text('control.release.invalid_metadata') ||
                  'متادیتای نامعتبر'
            );
         } finally {
            this.saving.set(false);
         }
      }
   }

   applyReleaseMetadata(metadata: WidgetReleaseMetadata): void {
      this.form.patchValue({
         widgetId: metadata.widgetId,
         version: metadata.version,
         kind: metadata.kind ?? 'content',
         displayName: metadata.displayName ?? metadata.widgetId,
         elementTag: metadata.elementTag,
         metadataIntegrity:
            typeof metadata.integrity === 'string'
               ? metadata.integrity
               : this.form.controls.metadataIntegrity.value,
         buildUrlFa: metadata.buildUrlFa ?? this.form.controls.buildUrlFa.value,
         integrityFa:
            metadata.integrityFa ?? this.form.controls.integrityFa.value,
         artifactKeyFa:
            metadata.artifactKeyFa ?? this.form.controls.artifactKeyFa.value,
         serviceKeys: metadata.serviceKeys ?? [],
         config: JSON.stringify(metadata.config ?? {}, null, 2)
      });
   }

   applyItem(item: WidgetReleaseItem): void {
      this.isEditMode.set(true);
      this.originalWidgetId = item.widgetId;
      this.form.patchValue({
         widgetId: item.widgetId,
         version: item.version,
         kind: item.kind ?? 'content',
         displayName: item.displayName ?? item.widgetId,
         logoUrl: item.logoUrl ?? '',
         elementTag: item.elementTag,
         buildUrl: item.buildUrl,
         integrity: item.integrity ?? '',
         artifactKey: item.artifactKey ?? '',
         buildUrlFa: item.buildUrlFa ?? '',
         integrityFa: item.integrityFa ?? '',
         artifactKeyFa: item.artifactKeyFa ?? '',
         metadataUrl: item.metadataUrl ?? '',
         metadataIntegrity: item.metadataIntegrity ?? '',
         metadataArtifactKey: item.metadataArtifactKey ?? '',
         channel: item.channel,
         status: item.status,
         rolloutPercent: item.rolloutPercent,
         serviceKeys: item.serviceKeys ?? [],
         config: JSON.stringify(item.config ?? {}, null, 2)
      });
      // Optionally disable widgetId and version fields since they are primary keys
      this.form.controls.widgetId.disable();
      this.form.controls.version.disable();
   }

   async submit(): Promise<void> {
      if (!this.form.invalid) {
         const { widgetId, metadataUrl, buildUrl, buildUrlFa } =
            this.form.getRawValue();

         if (this.originalWidgetId && widgetId !== this.originalWidgetId) {
            this.showAlert(
               'شناسه ویجت در فایل متادیتا با شناسه اصلی مغایرت دارد.'
            );
         } else {
            if (!metadataUrl) {
               this.showAlert('فایل متادیتا آپلود نشده است.');
            } else {
               if (!buildUrl || !buildUrlFa) {
                  this.showAlert(
                     'هر دو فایل بیلد انگلیسی و فارسی باید آپلود شوند.'
                  );
               } else {
                  this.saving.set(true);
                  try {
                     await firstValueFrom(
                        this.admin.upsertWidgetRelease(this.payload())
                     );
                     void this.router.navigate(['/services/releases']);
                  } catch (error) {
                     // e.g. service_contract_not_found for a service removed meanwhile.
                     this.showAlert(
                        (error instanceof HttpErrorResponse
                           ? resolveApiErrorMessage(
                                error.error,
                                this.runtime.config().locale
                             )
                           : null) ?? this.text('error.unexpected')
                     );
                  } finally {
                     this.saving.set(false);
                  }
               }
            }
         }
      }
   }

   private payload(): WidgetReleaseItem {
      const value = this.form.getRawValue();
      return {
         widgetId: value.widgetId,
         version: value.version,
         kind: value.kind,
         displayName: value.displayName,
         logoUrl: value.logoUrl,
         elementTag: value.elementTag,
         buildUrl: value.buildUrl,
         integrity: value.integrity,
         artifactKey: value.artifactKey,
         buildUrlFa: value.buildUrlFa,
         integrityFa: value.integrityFa,
         artifactKeyFa: value.artifactKeyFa,
         metadataUrl: value.metadataUrl,
         metadataIntegrity: value.metadataIntegrity,
         metadataArtifactKey: value.metadataArtifactKey,
         channel: value.channel as WidgetReleaseItem['channel'],
         status: value.status as WidgetReleaseItem['status'],
         rolloutPercent: Number(value.rolloutPercent) || 0,
         serviceKeys: value.serviceKeys,
         serviceRoutes: {},
         config: this.parseObject(value.config)
      };
   }

   private parseObject(value: string): Record<string, unknown> {
      const parsed = JSON.parse(value || '{}') as unknown;
      if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object')
         throw new Error('invalid_json');
      return parsed as Record<string, unknown>;
   }

   private parseReleaseMetadata(value: string): WidgetReleaseMetadata {
      const parsed = JSON.parse(value) as Partial<WidgetReleaseMetadata>;
      if (!supportsWidgetReleaseRuntime(parsed?.runtime))
         throw new Error('unsupported_widget_runtime');
      if (
         !parsed ||
         typeof parsed !== 'object' ||
         typeof parsed.widgetId !== 'string' ||
         typeof parsed.version !== 'string' ||
         typeof parsed.elementTag !== 'string'
      ) {
         throw new Error('invalid_widget_release_metadata');
      }
      return parsed as WidgetReleaseMetadata;
   }

   private shouldUseUploadedTag(
      widgetId: string,
      uploadedTag: string
   ): boolean {
      const current = this.form.controls.elementTag.value.trim();
      return (
         !current ||
         current === uploadedTag ||
         current === this.defaultElementTag(widgetId) ||
         current === this.defaultElementTag('widget.quick_stats')
      );
   }

   private defaultElementTag(widgetId: string): string {
      const clean = widgetId
         .trim()
         .toLowerCase()
         .replace(/^widget[._\s-]+/, '')
         .replace(/[._\s]+/g, '-')
         .replace(/[^a-z0-9-]/g, '');
      return clean.startsWith('b3w-') ? clean : `b3w-${clean}`;
   }
}
