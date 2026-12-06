import { HttpContext, httpResource } from '@angular/common/http';
import {
   ChangeDetectionStrategy,
   Component,
   computed,
   effect,
   inject,
   input
} from '@angular/core';
import type { MetabasePageActionBarBadge } from '@metabase-workspace/control/client';
import {
   ACTION_BAR_BADGE_MIN_REFRESH_SECONDS,
   actionBarBadgeValue
} from '@metabase-workspace/control/validators';
import {
   metabaseApiUrl,
   SKIP_ERROR_TOAST,
   SKIP_GLOBAL_LOADING,
   SKIP_SUCCESS_TOAST
} from '@metabase-workspace/meta/core';
import { ActionBarBadges } from '../../services/action-bar-badges.service';

/**
 * The count or dot on an action-bar shortcut. A widget badge follows the
 * `portal.action-bar.badge` intent; a service badge reads one field of a GET
 * through the BFF when shown, when the tab returns and every refresh period.
 * Failed reads hide the badge quietly.
 */
@Component({
   selector: 'lib-action-bar-badge',
   templateUrl: './action-bar-badge.html',
   styleUrl: './action-bar-badge.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class ActionBarBadge {
   private readonly badges = inject(ActionBarBadges);

   readonly badge = input.required<MetabasePageActionBarBadge>();

   private readonly service = httpResource<unknown>(() => {
      const badge = this.badge();
      return badge.source === 'service'
         ? {
              url: metabaseApiUrl(`/${badge.serviceKey}/${badge.path}`),
              withCredentials: true,
              context: new HttpContext()
                 .set(SKIP_ERROR_TOAST, true)
                 .set(SKIP_SUCCESS_TOAST, true)
                 .set(SKIP_GLOBAL_LOADING, true)
           }
         : undefined;
   });

   private readonly raw = computed<unknown>(() => {
      const badge = this.badge();
      if (badge.source === 'intent') return this.badges.read(badge.key);
      return this.service.hasValue()
         ? fieldAt(this.service.value(), badge.field)
         : undefined;
   });

   readonly count = computed(() => {
      const value = actionBarBadgeValue(this.raw());
      return typeof value === 'number' ? value : value ? 1 : 0;
   });
   readonly visible = computed(() => this.count() > 0);
   readonly text = computed(() =>
      this.count() > 99 ? '99+' : String(this.count())
   );

   constructor() {
      effect(onCleanup => {
         const badge = this.badge();
         if (badge.source === 'service') {
            const seconds = Math.max(
               badge.refreshSeconds ?? 0,
               ACTION_BAR_BADGE_MIN_REFRESH_SECONDS
            );
            const reloadWhenVisible = () => {
               if (document.visibilityState === 'visible')
                  this.service.reload();
            };
            const timer = badge.refreshSeconds
               ? setInterval(reloadWhenVisible, seconds * 1000)
               : undefined;
            document.addEventListener('visibilitychange', reloadWhenVisible);
            onCleanup(() => {
               if (timer !== undefined) clearInterval(timer);
               document.removeEventListener(
                  'visibilitychange',
                  reloadWhenVisible
               );
            });
         }
      });
   }
}

/** Reads `data.unread.count` style paths without evaluating anything. */
function fieldAt(value: unknown, path: string): unknown {
   return path
      .split('.')
      .reduce<unknown>(
         (current, key) =>
            current !== null &&
            typeof current === 'object' &&
            Object.prototype.hasOwnProperty.call(current, key)
               ? (current as Record<string, unknown>)[key]
               : undefined,
         value
      );
}
