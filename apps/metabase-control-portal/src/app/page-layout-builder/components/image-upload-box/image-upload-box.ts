import {
   ChangeDetectionStrategy,
   Component,
   input,
   output
} from '@angular/core';
import { IMAGE_ASSET_FILE_ACCEPT } from '@metabase-workspace/control/validators';

/**
 * Image picker with preview, upload spinner and hint, used for the page icon
 * and background. The parent store uploads the selected file.
 */
@Component({
   selector: 'mcp-image-upload-box',
   templateUrl: './image-upload-box.html',
   styleUrl: './image-upload-box.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class ImageUploadBox {
   readonly label = input.required<string>();
   readonly uploadText = input.required<string>();
   readonly previewAlt = input.required<string>();
   readonly hint = input('');
   readonly previewUrl = input<string | null>(null);
   readonly uploading = input(false);
   /** Shows a remove action next to an existing image when set. */
   readonly removeText = input<string | null>(null);
   readonly fileSelected = output<Event>();
   readonly removed = output<void>();
   readonly accept = IMAGE_ASSET_FILE_ACCEPT;
}
