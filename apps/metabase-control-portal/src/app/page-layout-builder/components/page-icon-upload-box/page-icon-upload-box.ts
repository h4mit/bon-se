import {
   ChangeDetectionStrategy,
   Component,
   computed,
   input,
   output,
   signal
} from '@angular/core';
import type { PortalIconType } from '@metabase-workspace/control/contracts';
import { IMAGE_ASSET_FILE_ACCEPT } from '@metabase-workspace/control/validators';
import { PageIconLottiePreview } from '../page-icon-lottie-preview/page-icon-lottie-preview';

/** Page icons alone may use .lottie; other image pickers retain their image allowlist. */
@Component({
   selector: 'mcp-page-icon-upload-box',
   imports: [PageIconLottiePreview],
   templateUrl: './page-icon-upload-box.html',
   styleUrl: '../image-upload-box/image-upload-box.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageIconUploadBox {
   readonly label = input.required<string>();
   readonly uploadText = input.required<string>();
   readonly previewAlt = input.required<string>();
   readonly hint = input('');
   readonly previewUrl = input<string | null>(null);
   readonly previewType = input<PortalIconType>('static');
   readonly previewErrorText = input.required<string>();
   readonly uploading = input(false);
   readonly removeText = input.required<string>();
   readonly fileSelected = output<Event>();
   readonly removed = output<void>();
   readonly previewFailed = output<void>();
   readonly accept = `${IMAGE_ASSET_FILE_ACCEPT},.lottie`;

   private readonly failedImageUrl = signal<string | null>(null);
   readonly imageFailed = computed(
      () => !!this.previewUrl() && this.failedImageUrl() === this.previewUrl()
   );

   markImageFailed(url: string): void {
      this.failedImageUrl.set(url);
      this.previewFailed.emit();
   }
}
