import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { MetabasePageActionBarBadge } from '@metabase-workspace/control/client';
import { IntentBus, RuntimeConfigService } from '@metabase-workspace/meta/core';
import { WIDGET_HOST_INTENTS } from '@metabase-workspace/meta/widget-contracts';
import { describe, expect, it } from 'vitest';
import { ActionBarBadge } from './action-bar-badge';

describe('ActionBarBadge', () => {
   const viewer = signal('user-1');

   function create(badge: MetabasePageActionBarBadge) {
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            {
               provide: RuntimeConfigService,
               useValue: { viewer: () => viewer() }
            }
         ]
      });
      const fixture = TestBed.createComponent(ActionBarBadge);
      fixture.componentRef.setInput('badge', badge);
      fixture.detectChanges();
      return {
         fixture,
         host: fixture.nativeElement as HTMLElement,
         bus: TestBed.inject(IntentBus),
         http: TestBed.inject(HttpTestingController)
      };
   }

   it('shows the count a widget publishes and hides it at zero', async () => {
      const { fixture, host, bus } = create({
         source: 'intent',
         key: 'notifications.unread',
         style: 'count'
      });

      await bus.dispatch({
         action: WIDGET_HOST_INTENTS.actionBarBadge,
         payload: { key: 'notifications.unread', value: 120 }
      });
      fixture.detectChanges();
      expect(host.querySelector('.badge--count')?.textContent?.trim()).toBe(
         '99+'
      );

      await bus.dispatch({
         action: WIDGET_HOST_INTENTS.actionBarBadge,
         payload: { key: 'notifications.unread', value: 0 }
      });
      fixture.detectChanges();
      expect(host.querySelector('.badge')).toBeNull();
   });

   it('ignores a malformed widget payload', async () => {
      const { fixture, host, bus } = create({
         source: 'intent',
         key: 'chat.new',
         style: 'dot'
      });

      const [accepted] = await bus.dispatch({
         action: WIDGET_HOST_INTENTS.actionBarBadge,
         payload: { key: 'chat.new', value: 'yes' }
      });
      fixture.detectChanges();

      expect(accepted).toBe(false);
      expect(host.querySelector('.badge')).toBeNull();
   });

   it('reads a service field quietly through the BFF', async () => {
      const { fixture, host, http } = create({
         source: 'service',
         serviceKey: 'notifications',
         path: 'v1/unread-count',
         field: 'data.count',
         style: 'dot'
      });
      TestBed.tick();

      http
         .expectOne('/api/notifications/v1/unread-count')
         .flush({ data: { count: 4 } });
      await fixture.whenStable();
      fixture.detectChanges();

      expect(host.querySelector('.badge--dot')).not.toBeNull();
   });
});
