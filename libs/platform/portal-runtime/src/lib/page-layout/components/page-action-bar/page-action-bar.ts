import {
   afterNextRender,
   ChangeDetectionStrategy,
   DestroyRef,
   ElementRef,
   signal,
   Component,
   computed,
   inject,
   input
} from '@angular/core';
import { Bon3AppHeader } from '@bon3/design-system/angular/app-header';
import { RouterLink } from '@angular/router';
import { ActionBarBadge } from '../action-bar-badge/action-bar-badge';
import { ActionBarMedia } from '../action-bar-media/action-bar-media';
import type { Bon3PageActionBar } from '@bon3/control-client';
import { AssetUrlPipe, RuntimeConfigService } from '@bon3/core';

@Component({
   selector: 'lib-page-action-bar',
   host: {
      '[class.bar-hidden]': 'hidden() && !actionBar().fixed',
      '[class.bar-elevated]': 'scrolled() && actionBar().fixed'
   },
   imports: [
      Bon3AppHeader,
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

   readonly actionBar = input.required<Bon3PageActionBar>();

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

   private readonly scrollHidden = signal(false);
   protected readonly hidden = this.scrollHidden.asReadonly();
   private readonly hasScrolled = signal(false);
   protected readonly scrolled = this.hasScrolled.asReadonly();

   constructor() {
      const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
      const cleanup = inject(DestroyRef);
      afterNextRender(() => {
         let parent = host.parentElement;
         while (
            parent &&
            !/^(auto|scroll|overlay)$/.test(getComputedStyle(parent).overflowY)
         ) {
            parent = parent.parentElement;
         }
         const scroller = parent ?? document.scrollingElement;
         const target = parent ?? window;
         let previous = scroller?.scrollTop ?? 0;
         this.hasScrolled.set(previous > 0);
         const update = () => {
            const top = Math.max(0, scroller?.scrollTop ?? 0);
            if (previous !== top) {
               this.scrollHidden.set(top > host.offsetHeight && top > previous);
               this.hasScrolled.set(top > 0);
               previous = top;
            }
         };
         target.addEventListener('scroll', update, { passive: true });
         cleanup.onDestroy(() => target.removeEventListener('scroll', update));
      });
   }
}
