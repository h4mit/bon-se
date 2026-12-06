import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';
import { hasEmptyWidgetSection } from '../../utils/page-layout-builder.logic';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import { PageAccessSection } from '../page-access-section/page-access-section';
import { PageActionBarSection } from '../page-action-bar-section/page-action-bar-section';
import { PageAppearanceSection } from '../page-appearance-section/page-appearance-section';
import { PageInfoSection } from '../page-info-section/page-info-section';
import { PageMenuSection } from '../page-menu-section/page-menu-section';
import { PageSchemaSection } from '../page-schema-section/page-schema-section';

/**
 * Page settings drawer. It owns the form element and the save action; each
 * business section is a child component bound to the same form.
 */
@Component({
   selector: 'mcp-page-layout-settings',
   imports: [
      BackdropClickDirective,
      ReactiveFormsModule,
      PageInfoSection,
      PageAppearanceSection,
      PageActionBarSection,
      PageMenuSection,
      PageAccessSection,
      PageSchemaSection
   ],
   templateUrl: './page-layout-settings.html',
   styleUrl: './page-layout-settings.scss',
   changeDetection: ChangeDetectionStrategy.OnPush,
   host: { '(document:keydown.escape)': 'close()' }
})
export class PageLayoutSettings {
   readonly store = inject(PageLayoutBuilderStore);
   readonly hasEmptySection = computed(() =>
      hasEmptyWidgetSection(this.store.layout())
   );

   close(): void {
      this.store.settingsDrawerOpen.set(false);
   }
}
