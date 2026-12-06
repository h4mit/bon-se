import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import {
   ACTION_BAR_BADGE_KEY_PATTERN,
   actionBarBadgeValue
} from '@metabase-workspace/control/validators';
import { IntentBus, RuntimeConfigService } from '@metabase-workspace/meta/core';
import { WIDGET_HOST_INTENTS } from '@metabase-workspace/meta/widget-contracts';
import type { ActionBarBadgeValues } from '../types/action-bar-badge.types';

/**
 * Badge values widgets publish with `portal.action-bar.badge`. Created by the
 * shell at start-up, so a widget may publish before any action bar renders.
 * Values belong to one viewer and are dropped when the viewer changes.
 */
@Injectable({ providedIn: 'root' })
export class ActionBarBadges {
   private readonly runtime = inject(RuntimeConfigService);
   private readonly state = signal<ActionBarBadgeValues>({
      viewer: '',
      values: {}
   });

   constructor() {
      const unregister = inject(IntentBus).register({
         action: WIDGET_HOST_INTENTS.actionBarBadge,
         description: 'intent.action_bar_badge.description',
         handle: payload => this.publish(payload)
      });
      inject(DestroyRef).onDestroy(unregister);
   }

   /** The latest value for `key` from the current viewer; reactive. */
   read(key: string): number | boolean | undefined {
      const state = this.state();
      return state.viewer === this.runtime.viewer()
         ? state.values[key]
         : undefined;
   }

   /** Ignores malformed payloads, so a widget bug never shows a badge. */
   private publish(payload: unknown): boolean {
      const { key, value } = (payload ?? {}) as {
         key?: unknown;
         value?: unknown;
      };
      const badge = actionBarBadgeValue(value);
      const accepted =
         typeof key === 'string' &&
         ACTION_BAR_BADGE_KEY_PATTERN.test(key) &&
         badge !== null;
      if (accepted) {
         const viewer = this.runtime.viewer();
         this.state.update(state => ({
            viewer,
            values: {
               ...(state.viewer === viewer ? state.values : {}),
               [key]: badge
            }
         }));
      }
      return accepted;
   }
}
