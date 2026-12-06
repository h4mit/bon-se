import {
   Component,
   computed,
   inject,
   ChangeDetectionStrategy
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { LayoutSlot } from '@metabase-workspace/meta/portal-runtime';
import { toSignal } from '@angular/core/rxjs-interop';
import { combineLatest, map } from 'rxjs';
import {
   ServiceCategoryService,
   VisibleServiceItem
} from '@metabase-workspace/control/client';

@Component({
   selector: 'lib-external-service-page',
   imports: [LayoutSlot, RouterLink],
   templateUrl: './external-service-page.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './external-service-page.scss'
})
export class ExternalServicePage {
   private readonly route = inject(ActivatedRoute);
   private readonly serviceCategory = inject(ServiceCategoryService);
   private readonly i18n = inject(LocalizationService);
   private readonly state = toSignal(
      combineLatest([
         this.route.paramMap,
         this.serviceCategory.listVisible()
      ]).pipe(
         map(([params, categories]) => {
            const items: { service: VisibleServiceItem; category: string }[] =
               [];
            for (const cat of categories) {
               for (const s of cat.services) {
                  items.push({ service: s, category: cat.label });
               }
            }
            const serviceKey = params.get('serviceKey') ?? '';
            const route = `services/${serviceKey}`;
            return (
               items.find(
                  item =>
                     item.service.key === serviceKey ||
                     item.service.serviceKey === serviceKey ||
                     item.service.route === route ||
                     item.service.route.endsWith(`/${route}`)
               ) ?? null
            );
         })
      ),
      { initialValue: null }
   );

   readonly item = computed(() => this.state());

   text(key: string): string {
      return this.i18n.t(key);
   }
}
