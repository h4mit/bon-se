import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   model
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AdminServicesService } from '@metabase-workspace/control/client';
import type { PageActionBarBadge } from '../../types/page-layout-builder.types';
import { ACTION_BAR_BADGE_REFRESH_OPTIONS } from './page-action-bar-badge-section.constants';

/**
 * The count or dot on a shortcut: published by a widget under a key, or read
 * from one field of a registered service through the BFF.
 */
@Component({
   selector: 'mcp-page-action-bar-badge-section',
   templateUrl: './page-action-bar-badge-section.html',
   styleUrl: './page-action-bar-badge-section.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageActionBarBadgeSection {
   private readonly admin = inject(AdminServicesService);

   readonly badge = model<PageActionBarBadge | undefined>();
   readonly refreshOptions = ACTION_BAR_BADGE_REFRESH_OPTIONS;

   private readonly services = rxResource({
      stream: () => this.admin.list()
   });
   /** Only services that answer GET can feed a badge. */
   readonly readableServices = computed(() =>
      (this.services.hasValue() ? this.services.value() : []).filter(service =>
         service.methods.some(method => method.toUpperCase() === 'GET')
      )
   );
   readonly servicesFailed = computed(() => !!this.services.error());

   toggle(event: Event): void {
      this.badge.set(
         (event.target as HTMLInputElement).checked
            ? { source: 'intent', key: '', style: 'count' }
            : undefined
      );
   }

   setSource(source: 'intent' | 'service'): void {
      const style = this.badge()?.style ?? 'count';
      this.badge.set(
         source === 'intent'
            ? { source, key: '', style }
            : { source, serviceKey: '', path: '', field: '', style }
      );
   }

   setStyle(style: 'count' | 'dot'): void {
      const badge = this.badge();
      if (badge) this.badge.set({ ...badge, style });
   }

   setText(field: 'key' | 'serviceKey' | 'path' | 'field', event: Event): void {
      const value = (
         event.target as HTMLInputElement | HTMLSelectElement
      ).value.trim();
      const badge = this.badge();
      if (badge)
         this.badge.set({ ...badge, [field]: value } as PageActionBarBadge);
   }

   setRefresh(event: Event): void {
      const badge = this.badge();
      if (badge?.source === 'service') {
         const seconds = Number((event.target as HTMLSelectElement).value);
         const { refreshSeconds: _previous, ...rest } = badge;
         this.badge.set(
            seconds > 0 ? { ...rest, refreshSeconds: seconds } : rest
         );
      }
   }
}
