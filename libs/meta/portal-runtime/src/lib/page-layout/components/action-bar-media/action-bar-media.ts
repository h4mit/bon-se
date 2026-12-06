import {
   afterRenderEffect,
   ChangeDetectionStrategy,
   Component,
   computed,
   ElementRef,
   inject,
   input,
   signal,
   viewChild
} from '@angular/core';
import { AssetUrlPipe } from '@metabase-workspace/meta/core';
import type {
   ActionBarMediaSource,
   LogoAnimation
} from '../../types/action-bar-media.types';
import { LogoAnimationLoader } from '../../services/logo-animation-loader.service';

/**
 * An action-bar image: the page logo or a shortcut icon. A Lottie plays once
 * when it appears, then again every `replayIntervalSeconds` while the tab is
 * visible, at the configured speed. Reduced-motion users see the first frame.
 */
@Component({
   selector: 'lib-action-bar-media',
   imports: [AssetUrlPipe],
   templateUrl: './action-bar-media.html',
   styleUrl: './action-bar-media.scss',
   changeDetection: ChangeDetectionStrategy.OnPush,
   host: { '[class.icon]': "variant() === 'icon'" }
})
export class ActionBarMedia {
   readonly media = input.required<ActionBarMediaSource>();
   readonly label = input('');
   /** `icon` is a 24px shortcut icon; `logo` is the 24px page logo, as tall as the portal logo. */
   readonly variant = input<'logo' | 'icon'>('logo');

   readonly animated = computed(() => this.media().type === 'lottie');
   private readonly loader = inject(LogoAnimationLoader);
   private readonly assetUrl = new AssetUrlPipe();
   private readonly failed = signal(false);
   readonly hidden = this.failed.asReadonly();
   private readonly container =
      viewChild<ElementRef<HTMLSpanElement>>('container');

   constructor() {
      afterRenderEffect(onCleanup => {
         const logo = this.media();
         const container = this.container()?.nativeElement;
         const url = this.assetUrl.transform(logo.url);
         if (logo.type === 'lottie' && container && url) {
            const abort = new AbortController();
            let animation: LogoAnimation | undefined;
            let timer: ReturnType<typeof setInterval> | undefined;
            this.failed.set(false);
            this.loader
               .load(url, container, abort.signal)
               .then(loaded => {
                  if (abort.signal.aborted) {
                     loaded.destroy();
                  } else {
                     animation = loaded;
                     animation.setSpeed(logo.speed ?? 1);
                     if (!prefersReducedMotion()) {
                        animation.goToAndPlay(0, true);
                        timer = replayEvery(animation, logo);
                     }
                  }
               })
               .catch(() => {
                  if (!abort.signal.aborted) this.failed.set(true);
               });
            onCleanup(() => {
               abort.abort();
               if (timer !== undefined) clearInterval(timer);
               animation?.destroy();
            });
         }
      });
   }
}

function replayEvery(
   animation: LogoAnimation,
   logo: ActionBarMediaSource
): ReturnType<typeof setInterval> | undefined {
   const seconds = logo.replayIntervalSeconds;
   return seconds && seconds > 0
      ? setInterval(() => {
           if (document.visibilityState === 'visible') {
              animation.goToAndPlay(0, true);
           }
        }, seconds * 1000)
      : undefined;
}

function prefersReducedMotion(): boolean {
   return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
