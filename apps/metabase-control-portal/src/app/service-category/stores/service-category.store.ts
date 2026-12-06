import {
   Injectable,
   computed,
   inject,
   linkedSignal,
   signal
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ControlPortalSelectionService } from '../../services/control-portal-selection.service';
import {
   AdminControlService,
   ServiceCategoryDto
} from '@metabase-workspace/control/client';

/** Provided by `ServiceCategoryComponent`: lives and loads only with it. */
@Injectable()
export class ServiceCategoryStore {
   private admin = inject(AdminControlService);

   private readonly portalSelection = inject(ControlPortalSelectionService);
   private readonly categoryResource = rxResource({
      params: () => this.portalSelection.selectedPortalName() || undefined,
      stream: ({ params }) => this.admin.listServiceCategories(params),
      defaultValue: [] as ServiceCategoryDto[]
   });
   readonly categories = computed(() =>
      this.categoryResource.hasValue() ? this.categoryResource.value() : []
   );
   readonly loading = this.categoryResource.isLoading;
   readonly saving = signal(false);
   readonly error = computed(() =>
      this.categoryResource.error() ? 'control.api.load_error' : null
   );
   private readonly selectedKeyState = linkedSignal({
      source: () => ({
         portal: this.portalSelection.selectedPortalName(),
         categories: this.categories()
      }),
      computation: (source, previous): string | null => {
         const selected =
            previous?.source.portal === source.portal ? previous.value : null;
         return source.categories.some(category => category.key === selected)
            ? selected
            : (source.categories[0]?.key ?? null);
      }
   });
   readonly selectedKey = this.selectedKeyState.asReadonly();
   readonly selectedCategory = computed(
      () =>
         this.categories().find(
            category => category.key === this.selectedKey()
         ) ?? null
   );

   selectCategory(key: string | null) {
      this.selectedKeyState.set(key);
   }

   addCategory(category: ServiceCategoryDto) {
      this.categoryResource.value.set([...this.categories(), category]);
      this.selectedKeyState.set(category.key);
   }

   updateCategoryInState(category: ServiceCategoryDto) {
      this.categoryResource.value.update(cats =>
         cats.map(c => (c.key === category.key ? category : c))
      );
   }

   removeCategoryFromState(key: string) {
      // selectedKeyState falls back to the first remaining category itself.
      this.categoryResource.value.update(cats =>
         cats.filter(c => c.key !== key)
      );
   }
}
