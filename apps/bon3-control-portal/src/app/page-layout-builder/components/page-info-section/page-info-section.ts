import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
   ControlContainer,
   FormGroupDirective,
   ReactiveFormsModule
} from '@angular/forms';
import { PageIconUploadBox } from '../page-icon-upload-box/page-icon-upload-box';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';

/**
 * Path, category, icon and order of the page.
 * Binds to the drawer's form (`ControlContainer`), so the parent validates
 * and saves the page as one form.
 */
@Component({
   selector: 'mcp-page-info-section',
   imports: [ReactiveFormsModule, PageIconUploadBox],
   viewProviders: [
      { provide: ControlContainer, useExisting: FormGroupDirective }
   ],
   templateUrl: './page-info-section.html',
   styleUrl: '../../page-layout-settings/sections/_settings-fields.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageInfoSection {
   readonly store = inject(PageLayoutBuilderStore);
}
