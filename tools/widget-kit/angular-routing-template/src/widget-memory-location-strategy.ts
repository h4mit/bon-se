import { type LocationChangeListener, LocationStrategy } from '@angular/common';
import { Injectable } from '@angular/core';

type HistoryEntry = [path: string, state: unknown];

function normalizePath(path: string, query = ''): string {
   const normalized = path.startsWith('/') ? path : `/${path}`;
   if (!query) return normalized;
   return query.startsWith('?')
      ? `${normalized}${query}`
      : `${normalized}?${query}`;
}

/**
 * Keeps the widget router isolated from the portal browser URL. The widget
 * keeps its own history, so `Location.back()` and `forward()` move between
 * the widget's pages without touching `window.history`.
 */
@Injectable()
export class WidgetMemoryLocationStrategy extends LocationStrategy {
   private readonly entries: HistoryEntry[] = [['/', null]];
   private index = 0;
   private readonly listeners = new Set<LocationChangeListener>();

   path(): string {
      return this.entry()[0];
   }

   prepareExternalUrl(internal: string): string {
      return normalizePath(internal);
   }

   getState(): unknown {
      return this.entry()[1];
   }

   pushState(state: unknown, _title: string, url: string, query: string): void {
      const path = normalizePath(url, query);
      // Navigating to the page already shown must not add a step to go back
      // through. A new page drops the pages that were ahead of it.
      if (path !== this.path()) {
         this.index += 1;
         this.entries.length = this.index;
      }
      this.entries[this.index] = [path, state];
   }

   replaceState(
      state: unknown,
      _title: string,
      url: string,
      query: string
   ): void {
      this.entries[this.index] = [normalizePath(url, query), state];
   }

   forward(): void {
      this.historyGo(1);
   }

   back(): void {
      this.historyGo(-1);
   }

   historyGo(relativePosition: number): void {
      const target = this.index + relativePosition;
      if (!this.entries[target]) return;
      this.index = target;
      this.listeners.forEach(listener => {
         listener({ type: 'popstate', state: this.getState() });
      });
   }

   onPopState(listener: LocationChangeListener): void {
      this.listeners.add(listener);
   }

   getBaseHref(): string {
      return '';
   }

   private entry(): HistoryEntry {
      return this.entries[this.index] ?? ['/', null];
   }
}
