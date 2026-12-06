import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import type { ResolvedThemeMode } from '../types/settings.types';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * The device colour scheme, live. Web, PWA and the Capacitor WebViews
 * (DayNight on Android, the system style on iOS) all report it here.
 */
@Injectable({ providedIn: 'root' })
export class SystemColorSchemeService {
   private readonly query =
      typeof globalThis.matchMedia === 'function'
         ? globalThis.matchMedia(DARK_QUERY)
         : null;
   private readonly state = signal<ResolvedThemeMode>(
      this.query?.matches ? 'dark' : 'light'
   );
   readonly scheme = this.state.asReadonly();

   constructor() {
      const query = this.query;
      if (query) {
         const listener = (event: MediaQueryListEvent): void =>
            this.state.set(event.matches ? 'dark' : 'light');
         query.addEventListener('change', listener);
         inject(DestroyRef).onDestroy(() =>
            query.removeEventListener('change', listener)
         );
      }
   }
}
