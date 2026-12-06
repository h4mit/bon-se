import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
   ControlContainer,
   FormGroupDirective,
   ReactiveFormsModule
} from '@angular/forms';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';

/**
 * Whether and how the page shows its top action bar.
 * Binds to the drawer's form (`ControlContainer`), so the parent validates
 * and saves the page as one form.
 */
@Component({
   selector: 'mcp-page-action-bar-section',
   imports: [ReactiveFormsModule],
   viewProviders: [
      { provide: ControlContainer, useExisting: FormGroupDirective }
   ],
   templateUrl: './page-action-bar-section.html',
   styleUrl: '../../page-layout-settings/sections/_settings-fields.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageActionBarSection {
   readonly store = inject(PageLayoutBuilderStore);
}
