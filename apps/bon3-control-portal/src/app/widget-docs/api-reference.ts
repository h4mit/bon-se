import { DOCUMENT } from '@angular/common';
import {
   ChangeDetectionStrategy,
   Component,
   DestroyRef,
   inject,
   signal
} from '@angular/core';
import { LocalizationService, RuntimeConfigService } from '@bon3/core';
import { referenceNavigation } from './reference-navigation';
import { referenceOptions } from './reference-options';
import type { ReferenceWindow } from './types/reference-window.types';

@Component({
   selector: 'mcp-api-reference',
   templateUrl: './api-reference.html',
   styleUrl: './api-reference.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class ApiReference {
   private readonly doc = inject(DOCUMENT);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly lifetime = inject(DestroyRef);
   private readonly status = signal<'loading' | 'ready' | 'failed'>('loading');
   readonly state = this.status.asReadonly();
   readonly i18n = inject(LocalizationService);

   mount(frame: HTMLIFrameElement): void {
      const win = frame.contentWindow as ReferenceWindow | null;
      const inner = frame.contentDocument;
      const host = inner?.getElementById('reference');
      const page = this.doc.defaultView;
      if (win?.Redoc && inner && host && page) {
         const events = new AbortController();
         this.lifetime.onDestroy(() => events.abort());
         inner.documentElement.lang = this.runtime.config().locale;
         const globalStyle = this.doc.querySelector<HTMLLinkElement>(
            'link[rel="stylesheet"][href*="styles"]'
         );
         if (globalStyle) {
            const sheet = inner.createElement('link');
            sheet.rel = 'stylesheet';
            sheet.href = globalStyle.href;
            inner.head.prepend(sheet);
         }
         referenceNavigation(win, page, events.signal);
         try {
            win.Redoc.init(
               '/widget-api.json',
               referenceOptions(key => this.i18n.t(key)),
               host,
               error => {
                  if (!this.lifetime.destroyed) {
                     if (error) {
                        events.abort();
                        this.status.set('failed');
                     } else {
                        this.status.set('ready');
                        win.requestAnimationFrame(() =>
                           this.labelControls(inner, events.signal)
                        );
                     }
                  }
               }
            );
         } catch {
            events.abort();
            this.status.set('failed');
         }
      } else {
         this.status.set('failed');
      }
   }

   retry(): void {
      this.status.set('loading');
   }

   private labelControls(inner: Document, cancellation: AbortSignal): void {
      const search = inner.querySelector<HTMLInputElement>('.search-input');
      if (search) {
         search.placeholder = this.i18n.t('control.docs.search_reference');
         search.setAttribute('aria-label', search.placeholder);
      }
      const toggle = inner.querySelector<HTMLElement>('.menu-content + div');
      if (toggle) {
         toggle.tabIndex = 0;
         toggle.setAttribute('role', 'button');
         toggle.setAttribute(
            'aria-label',
            this.i18n.t('control.docs.reference_menu')
         );
         toggle.addEventListener(
            'keydown',
            event => {
               if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  toggle.click();
               }
            },
            { signal: cancellation }
         );
      }
   }
}
