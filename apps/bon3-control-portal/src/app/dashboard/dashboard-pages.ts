import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input,
   LOCALE_ID
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { PageLayoutBuilderApi } from '../page-layout-builder/services/page-layout-builder.api';
import type { PageCatalogItem } from '../page-layout-builder/types/page-layout-builder.types';

@Component({
   selector: 'mcp-dashboard-pages',
   imports: [RouterLink],
   templateUrl: './dashboard-pages.html',
   styleUrl: './dashboard-pages.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardPages {
   private readonly api = inject(PageLayoutBuilderApi);
   private readonly i18n = inject(LocalizationService);
   private readonly locale = inject(LOCALE_ID);
   readonly portalName = input.required<string>();
   readonly canEditPages = input.required<boolean>();
   readonly catalog = rxResource({
      params: () => this.portalName(),
      stream: ({ params }) => this.api.pages(params)
   });

   pageLabel(page: PageCatalogItem): string {
      const labels = this.locale.startsWith('fa')
         ? [page.labelFa, page.labelEn]
         : [page.labelEn, page.labelFa];
      return labels.find(Boolean) || page.pageName;
   }

   text(key: string): string {
      return this.i18n.t(key);
   }
}
