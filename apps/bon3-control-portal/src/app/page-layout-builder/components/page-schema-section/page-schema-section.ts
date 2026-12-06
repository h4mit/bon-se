import {
   ChangeDetectionStrategy,
   Component,
   inject,
   signal
} from '@angular/core';
import {
   ControlContainer,
   FormGroupDirective,
   ReactiveFormsModule
} from '@angular/forms';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';

/**
 * Raw page schema, collapsed by default, for advanced edits.
 * Binds to the drawer's form (`ControlContainer`), so the parent validates
 * and saves the page as one form.
 */
@Component({
   selector: 'mcp-page-schema-section',
   imports: [ReactiveFormsModule],
   viewProviders: [
      { provide: ControlContainer, useExisting: FormGroupDirective }
   ],
   templateUrl: './page-schema-section.html',
   styleUrl: '../../page-layout-settings/sections/_settings-fields.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageSchemaSection {
   readonly store = inject(PageLayoutBuilderStore);
   private readonly expanded = signal(false);
   readonly showAdvancedSchema = this.expanded.asReadonly();

   toggleAdvancedSchema(): void {
      this.expanded.update(value => !value);
   }
}
