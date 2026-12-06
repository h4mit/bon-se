import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
   ControlContainer,
   FormGroupDirective,
   ReactiveFormsModule
} from '@angular/forms';
import { MultiSelect } from '../../../shared/components/multi-select/multi-select';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import { PortalPermissionCatalogStore } from '../../stores/portal-permission-catalog.store';

/**
 * Who may see the page: KYC level and the Keycloak page permissions (from
 * the portal catalog) the viewer must all hold.
 * Binds to the drawer's form (`ControlContainer`), so the parent validates
 * and saves the page as one form.
 */
@Component({
   selector: 'mcp-page-access-section',
   imports: [ReactiveFormsModule, MultiSelect],
   viewProviders: [
      { provide: ControlContainer, useExisting: FormGroupDirective }
   ],
   templateUrl: './page-access-section.html',
   styleUrl: '../../page-layout-settings/sections/_settings-fields.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageAccessSection {
   readonly store = inject(PageLayoutBuilderStore);
   readonly permissions = inject(PortalPermissionCatalogStore);
}
