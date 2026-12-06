import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TeyfAppHeader } from '@teyf/angular/app-header';
import { ActionBarBadge } from '../action-bar-badge/action-bar-badge';
import { ActionBarMedia } from '../action-bar-media/action-bar-media';
import type { MetabasePageActionBar } from '@metabase-workspace/control/client';
import {
   AssetUrlPipe,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';

/**
 * The page header configured in Control (`schema.actionBar`), laid out like
 * the other portal pages: the page logo (or else the portal logo) at the start, the title in the
 * middle and the page actions together at the end. A fixed bar stays visible
 * and turns to glass over scrolled content; otherwise it slides away while
 * scrolling down and returns on the first scroll up. Teyf finds the shell's
 * scrolling container itself and owns the bar's surface, so `backgroundColor`
 * is not applied.
 */
@Component({
   selector: 'lib-page-action-bar',
   imports: [
      TeyfAppHeader,
      RouterLink,
      AssetUrlPipe,
      ActionBarBadge,
      ActionBarMedia
   ],
   templateUrl: './page-action-bar.html',
   styleUrl: './page-action-bar.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageActionBar {
   private readonly runtime = inject(RuntimeConfigService);

   readonly actionBar = input.required<MetabasePageActionBar>();

   readonly logo = computed(() =>
      this.actionBar().logo?.url ? this.actionBar().logo : undefined
   );
   readonly title = computed(() => this.actionBar().title?.trim() || undefined);
   readonly brand = computed(() => {
      const branding = this.runtime.config().branding;
      const logo =
         branding?.logoUrls?.['sidebar'] || branding?.logoUrls?.['app'];
      return logo ? { logo, name: branding?.displayName || '' } : undefined;
   });
   /** `right` sits next to the title, `left` in the corner. */
   readonly actions = computed(() =>
      [this.actionBar().right, this.actionBar().left].flatMap(action =>
         action?.iconUrl && action.pageName
            ? [
                 {
                    pageName: action.pageName,
                    icon: {
                       url: action.iconUrl,
                       type: action.iconType ?? ('static' as const)
                    },
                    badge: action.badge
                 }
              ]
            : []
      )
   );

   readonly scrollMode = computed(() =>
      this.actionBar().fixed ? 'elevate' : 'hide'
   );
}
