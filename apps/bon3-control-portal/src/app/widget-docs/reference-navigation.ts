import type { ReferenceWindow } from './types/reference-window.types';

export function referenceNavigation(
   frame: ReferenceWindow,
   page: Window,
   signal: AbortSignal
): void {
   function fromPage(): void {
      const hash = page.location.hash;
      const target = hash && hash !== '#reference' ? hash : '';
      if (frame.location.hash !== target) {
         frame.history.replaceState(null, '', frame.location.pathname + target);
         frame.dispatchEvent(new HashChangeEvent('hashchange'));
      }
   }

   function fromFrame(): void {
      const target = frame.location.hash || '#reference';
      if (page.location.hash !== target) {
         page.history.replaceState(page.history.state, '', target);
      }
   }

   fromPage();
   frame.addEventListener('hashchange', fromFrame, { signal });
   page.addEventListener('hashchange', fromPage, { signal });
   if (frame.navigation) {
      frame.navigation.addEventListener('currententrychange', fromFrame, {
         signal
      });
   } else {
      let timer = 0;
      const sync = () => {
         frame.clearTimeout(timer);
         timer = frame.setTimeout(fromFrame, 160);
      };
      frame.addEventListener('scroll', sync, { signal, passive: true });
      frame.document.addEventListener('click', sync, { signal });
      frame.document.addEventListener('keyup', sync, { signal });
      signal.addEventListener('abort', () => frame.clearTimeout(timer), {
         once: true
      });
   }
}
