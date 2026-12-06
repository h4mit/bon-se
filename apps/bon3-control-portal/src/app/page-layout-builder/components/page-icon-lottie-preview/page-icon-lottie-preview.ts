import {
   afterRenderEffect,
   ChangeDetectionStrategy,
   Component,
   ElementRef,
   input,
   output,
   signal,
   viewChild
} from '@angular/core';
import { strFromU8 } from 'fflate';
import type { PageIconPreview } from '../../types/page-icon-preview.types';
import { unpackPageIconArchive } from './page-icon-lottie-archive';

let playerReady: Promise<void> | undefined;

function loadPlayer(): Promise<void> {
   if (window.lottie) return Promise.resolve();
   playerReady ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/vendor/lottie-web/lottie_svg.min.js';
      script.onload = () => resolve();
      script.onerror = () => {
         script.remove();
         reject(new Error('lottie_player_unavailable'));
      };
      document.head.appendChild(script);
   }).catch((error: unknown) => {
      playerReady = undefined;
      throw error;
   });
   return playerReady;
}

/** Renders a page-icon archive after its picker or catalog card enters the viewport. */
@Component({
   selector: 'mcp-page-icon-lottie-preview',
   templateUrl: './page-icon-lottie-preview.html',
   styleUrl: './page-icon-lottie-preview.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageIconLottiePreview {
   readonly src = input.required<string>();
   readonly label = input.required<string>();
   readonly errorText = input.required<string>();
   /** Playback speed; 1 plays the animation as authored. */
   readonly speed = input(1);
   /** Replays the animation every N seconds, as the portal action bar does. */
   readonly replayEverySeconds = input<number | null>(null);
   private readonly container =
      viewChild.required<ElementRef<HTMLDivElement>>('container');
   private readonly previewError = signal(false);
   readonly failed = this.previewError.asReadonly();
   /** Lets the editor block saving an icon that cannot be shown. */
   readonly previewFailed = output<void>();
   private readonly playbackFailed = () => this.fail();

   constructor() {
      afterRenderEffect(onCleanup => {
         const src = this.src();
         const speed = this.speed();
         const every = this.replayEverySeconds();
         const container = this.container().nativeElement;
         const abort = new AbortController();
         let preview: PageIconPreview | undefined;
         let timer: ReturnType<typeof setInterval> | undefined;
         this.previewError.set(false);
         void this.render(src, container, abort.signal).then(value => {
            if (abort.signal.aborted) {
               this.dispose(value);
            } else if (!value) {
               this.fail();
            } else {
               preview = value;
               value.animation.setSpeed(speed);
               if (every && every > 0) {
                  timer = setInterval(
                     () => value.animation.goToAndPlay(0, true),
                     every * 1000
                  );
               }
            }
         });
         onCleanup(() => {
            abort.abort();
            if (timer !== undefined) clearInterval(timer);
            this.dispose(preview);
         });
      });
   }

   private async render(
      src: string,
      container: HTMLElement,
      abortSignal: AbortSignal
   ): Promise<PageIconPreview | undefined> {
      try {
         const [response] = await Promise.all([
            fetch(src, { signal: abortSignal }),
            loadPlayer()
         ]);
         if (!response.ok) throw new Error('lottie_preview_unavailable');
         const files = await unpackPageIconArchive(
            new Uint8Array(await response.arrayBuffer()),
            abortSignal
         );
         // Same selection as the Teyf 1.5.2 navigation loader, so the preview
         // never shows an animation the portal would not play.
         const manifest = JSON.parse(strFromU8(files['manifest.json'])) as {
            animations?: { id: string }[];
            initial?: { animation?: string };
         };
         const id = manifest.initial?.animation ?? manifest.animations?.[0]?.id;
         const path = Object.keys(files).find(
            name =>
               /^(?:animations|a)\//.test(name) && name.endsWith(`/${id}.json`)
         );
         if (!path) throw new Error('lottie_preview_unavailable');
         const data: unknown = JSON.parse(strFromU8(files[path]));
         if (abortSignal.aborted) return undefined;
         const player = window.lottie;
         if (!player) throw new Error('lottie_player_unavailable');
         const animation = player.loadAnimation({
            container,
            renderer: 'svg',
            loop: false,
            autoplay: true,
            animationData: data
         });
         animation.addEventListener('error', this.playbackFailed);
         animation.addEventListener('data_failed', this.playbackFailed);
         return { animation };
      } catch {
         return undefined;
      }
   }

   private fail(): void {
      this.previewError.set(true);
      this.previewFailed.emit();
   }

   private dispose(preview: PageIconPreview | undefined): void {
      preview?.animation.removeEventListener('error', this.playbackFailed);
      preview?.animation.removeEventListener(
         'data_failed',
         this.playbackFailed
      );
      preview?.animation.destroy();
   }
}
