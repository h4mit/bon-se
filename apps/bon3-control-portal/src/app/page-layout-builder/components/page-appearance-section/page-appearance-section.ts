import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
   ControlContainer,
   FormGroupDirective,
   ReactiveFormsModule
} from '@angular/forms';
import { ImageUploadBox } from '../image-upload-box/image-upload-box';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';

/**
 * Layout and background of the page.
 * Binds to the drawer's form (`ControlContainer`), so the parent validates
 * and saves the page as one form.
 */
@Component({
   selector: 'mcp-page-appearance-section',
   imports: [ReactiveFormsModule, ImageUploadBox],
   viewProviders: [
      { provide: ControlContainer, useExisting: FormGroupDirective }
   ],
   templateUrl: './page-appearance-section.html',
   styleUrl: '../../page-layout-settings/sections/_settings-fields.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageAppearanceSection {
   readonly store = inject(PageLayoutBuilderStore);
}
