import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
   ControlContainer,
   FormGroupDirective,
   ReactiveFormsModule
} from '@angular/forms';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';

/**
 * Display title of the page and whether the portal menu lists it.
 * Binds to the drawer's form (`ControlContainer`), so the parent validates
 * and saves the page as one form.
 */
@Component({
   selector: 'mcp-page-menu-section',
   imports: [ReactiveFormsModule],
   viewProviders: [
      { provide: ControlContainer, useExisting: FormGroupDirective }
   ],
   templateUrl: './page-menu-section.html',
   styleUrl: '../../page-layout-settings/sections/_settings-fields.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageMenuSection {
   readonly store = inject(PageLayoutBuilderStore);
}
