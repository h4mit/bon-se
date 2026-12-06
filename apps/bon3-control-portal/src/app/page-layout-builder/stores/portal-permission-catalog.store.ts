import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ControlPortalSelectionService } from '../../services/control-portal-selection.service';
import type { MultiSelectOption } from '../../shared/types/multi-select.types';
import { PageLayoutBuilderApi } from '../services/page-layout-builder.api';

/**
 * The selected portal's Keycloak permission catalog as multi-select options:
 * page keys for page settings, widget keys for slots. Switching portal
 * cancels the previous request.
 */
@Injectable()
export class PortalPermissionCatalogStore {
   private readonly api = inject(PageLayoutBuilderApi);
   private readonly portalName = inject(ControlPortalSelectionService)
      .selectedPortalName;

   private readonly catalog = rxResource({
      params: () => this.portalName() || undefined,
      stream: ({ params }) => this.api.permissionCatalog(params)
   });

   readonly loading = this.catalog.isLoading;
   readonly failed = computed(() => !!this.catalog.error());
   readonly pageOptions = computed(() =>
      toOptions(this.catalog.value()?.page ?? [])
   );
   readonly widgetOptions = computed(() =>
      toOptions(this.catalog.value()?.widget ?? [])
   );
}

/** `type:resource:scope` -> label `resource · scope`, hint the full key. */
function toOptions(keys: readonly string[]): MultiSelectOption[] {
   return keys.map(value => {
      const [, resource = value, scope = ''] = value.split(':');
      return {
         value,
         label: scope ? `${resource} · ${scope}` : resource,
         hint: value
      };
   });
}
