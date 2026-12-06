import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   output
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MultiSelect } from '../../../shared/components/multi-select/multi-select';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import { PortalPermissionCatalogStore } from '../../stores/portal-permission-catalog.store';
import type {
   PageItem,
   PageKycVisibility
} from '../../types/page-layout-builder.types';
import { resolveKycVisibility } from '../../utils/page-layout-builder.logic';

/**
 * Who may see one canvas item: its KYC level and, for a widget slot, the
 * Keycloak widget permissions (from the portal catalog) the viewer must all
 * hold. Reports changes; the builder applies them to the layout.
 */
@Component({
   selector: 'mcp-page-slot-access',
   imports: [FormsModule, MultiSelect],
   templateUrl: './page-slot-access.html',
   styleUrl: './page-slot-access.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageSlotAccess {
   readonly store = inject(PageLayoutBuilderStore);
   readonly permissions = inject(PortalPermissionCatalogStore);
   readonly item = input.required<PageItem>();
   readonly kycVisibilityChange = output<PageKycVisibility>();
   readonly permissionsChange = output<string[]>();

   readonly kycVisibility = computed(() => resolveKycVisibility(this.item()));
   readonly slotPermissions = computed(() => {
      const item = this.item();
      return item.type === 'slot' ? (item.requiredPermissions ?? []) : null;
   });

   setKycVisibility(event: Event): void {
      const value = (event.target as HTMLSelectElement).value;
      if (value === 'all' || value === 'registered' || value === 'verified')
         this.kycVisibilityChange.emit(value);
   }
}
