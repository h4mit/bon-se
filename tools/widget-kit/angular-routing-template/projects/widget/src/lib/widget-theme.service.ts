import { computed, Injectable, signal } from '@angular/core';
import {
   WIDGET_THEME_ACTIONS,
   type WidgetContext,
   type WidgetHostApi,
   type WidgetThemeMode,
   type WidgetThemeModeSetResponse,
   type WidgetThemeSetResponse
} from './widget-contract';

@Injectable({ providedIn: 'root' })
export class WidgetThemeService {
   private readonly contextState = signal<WidgetContext | null>(null);
   private host: WidgetHostApi | null = null;

   readonly name = computed(
      () => this.contextState()?.theme?.name ?? 'default'
   );
   readonly tokens = computed(() => this.contextState()?.theme?.tokens ?? {});
   /** Light/dark preference; `system` (the default) follows the device. */
   readonly mode = computed<WidgetThemeMode>(
      () => this.contextState()?.theme?.mode ?? 'system'
   );
   readonly resolvedMode = computed<'light' | 'dark'>(
      () => this.contextState()?.theme?.resolvedMode ?? 'light'
   );

   connect(context: WidgetContext | null, host: WidgetHostApi | null): void {
      this.contextState.set(context);
      this.host = host;
   }

   is(name: string): boolean {
      return this.name() === name;
   }

   token(name: string, fallback = ''): string {
      return this.tokens()[name] ?? fallback;
   }

   async set(name: string): Promise<void> {
      if (!this.host) throw new Error('theme_host_unavailable');
      const [result] = await this.host.execute<WidgetThemeSetResponse>({
         action: WIDGET_THEME_ACTIONS.set,
         payload: { name }
      });
      if (result?.name !== name) throw new Error('theme_action_unsupported');
   }

   /** Asks the portal to switch light/dark/system; it is kept on the device. */
   async setMode(mode: WidgetThemeMode): Promise<void> {
      if (!this.host) throw new Error('theme_host_unavailable');
      const [result] = await this.host.execute<WidgetThemeModeSetResponse>({
         action: WIDGET_THEME_ACTIONS.setMode,
         payload: { mode }
      });
      if (result?.mode !== mode) {
         throw new Error('theme_mode_action_unsupported');
      }
   }
}
