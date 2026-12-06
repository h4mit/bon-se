import {
   afterRenderEffect,
   ChangeDetectionStrategy,
   Component,
   ElementRef,
   inject,
   input,
   signal,
   viewChild
} from '@angular/core';
import { Bon3Icon } from '@bon3/design-system/angular/icon';
import { AssetUrlPipe } from '@bon3/core';
import { LogoAnimationLoader, type LogoAnimation } from '@bon3/portal-runtime';
import type { MobileNavIcon } from '../../types/shell.types';

@Component({
   selector: 'lib-mobile-nav-media',
   imports: [AssetUrlPipe, Bon3Icon],
   changeDetection: ChangeDetectionStrategy.OnPush,
   templateUrl: './mobile-nav-media.html',
   styleUrl: './mobile-nav-media.scss',
   host: { 'aria-hidden': 'true' }
})
export class MobileNavMedia {
   readonly icon = input.required<MobileNavIcon>();
   private readonly container = viewChild<ElementRef<HTMLElement>>('animation');
   private readonly loader = inject(LogoAnimationLoader);
   private readonly player = signal<LogoAnimation | null>(null);
   private readonly assetUrl = new AssetUrlPipe();
   readonly ready = this.player.asReadonly();

   constructor() {
      afterRenderEffect(onCleanup => {
         const src = this.assetUrl.transform(this.icon().animation);
         const element = this.container()?.nativeElement;
         if (src && element) {
            const abort = new AbortController();
            let player: LogoAnimation | undefined;
            this.loader
               .load(src, element, abort.signal)
               .then(loaded => {
                  if (abort.signal.aborted) loaded.destroy();
                  else {
                     player = loaded;
                     loaded.setSpeed(0.5);
                     this.player.set(loaded);
                     const showFallback = () => {
                        if (!abort.signal.aborted) this.player.set(null);
                     };
                     loaded.addEventListener('data_failed', showFallback);
                     loaded.addEventListener('error', showFallback);
                  }
               })
               .catch(() => {
                  if (!abort.signal.aborted) this.player.set(null);
               });
            onCleanup(() => {
               abort.abort();
               player?.destroy();
               this.player.set(null);
            });
         }
      });
   }

   play(): void {
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
         this.player()?.goToAndPlay(0, true);
      }
   }
}
