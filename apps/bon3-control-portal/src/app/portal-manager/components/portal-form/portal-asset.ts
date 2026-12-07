import {
   ChangeDetectionStrategy,
   Component,
   DestroyRef,
   computed,
   inject,
   input,
   output,
   signal
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { LocalizationService, ToastService } from '@bon3/core';
import {
   IMAGE_ASSET_FILE_ACCEPT,
   isSupportedImageAssetMetadata
} from '@bon3/control-validators';
import { PortalManagerFormService } from '../../services/portal-manager-form.service';
import { PortalManagerApiService } from '../../services/portal-manager-api.service';

@Component({
   selector: 'mcp-portal-asset',
   templateUrl: './portal-asset.html',
   styleUrl: './portal-asset.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalAsset {
   readonly kind = input.required<'logo' | 'favicon'>();
   readonly enabled = input.required<boolean>();
   readonly target = input.required<string>();
   readonly failed = output();
   readonly i18n = inject(LocalizationService);
   private readonly api = inject(PortalManagerApiService);
   private readonly toast = inject(ToastService);
   private readonly destroyRef = inject(DestroyRef);
   private readonly fields = inject(PortalManagerFormService).form.controls;
   private readonly logo = toSignal(this.fields.logoKey.valueChanges, {
      initialValue: this.fields.logoKey.value
   });
   private readonly favicon = toSignal(this.fields.faviconKey.valueChanges, {
      initialValue: this.fields.faviconKey.value
   });
   readonly preview = computed(() =>
      this.api.assetUrl(this.kind() === 'logo' ? this.logo() : this.favicon())
   );
   readonly accept = IMAGE_ASSET_FILE_ACCEPT;
   readonly uploading = signal(false);

   async upload(picker: HTMLInputElement): Promise<void> {
      const file = picker.files?.[0];
      const name = this.target();
      const logo = this.kind() === 'logo';
      if (file && this.enabled() && !this.uploading()) {
         if (!isSupportedImageAssetMetadata(file.name, file.type)) {
            this.toast.error(
               this.i18n.t(
                  logo
                     ? 'control.portals.logo_svg_error'
                     : 'control.portals.favicon_format_error'
               )
            );
         } else {
            this.uploading.set(true);
            try {
               const result = logo
                  ? await this.api.uploadLogo(name, file)
                  : await this.api.uploadFavicon(name, file);
               if (this.target() === name && !this.destroyRef.destroyed) {
                  (logo
                     ? this.fields.logoKey
                     : this.fields.faviconKey
                  ).setValue(result.key);
                  this.toast.success(
                     this.i18n.t(`control.portals.${this.kind()}_success`)
                  );
               }
            } catch {
               if (!this.destroyRef.destroyed) {
                  this.failed.emit();
                  this.toast.error(
                     this.i18n.t(`control.portals.${this.kind()}_failed`)
                  );
               }
            } finally {
               this.uploading.set(false);
            }
         }
         picker.value = '';
      }
   }
}
