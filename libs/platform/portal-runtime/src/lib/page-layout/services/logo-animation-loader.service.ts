import { Injectable } from '@angular/core';
import type {
   DotLottieManifest,
   LogoAnimation,
   LogoPlayer
} from '../types/action-bar-media.types';

/**
 * Loads a `.lottie` (dotLottie) or Lottie JSON logo into `container`, paused
 * on its first frame. The renderer and unzip code are fetched only when a
 * page actually shows an animated logo.
 */
@Injectable({ providedIn: 'root' })
export class LogoAnimationLoader {
   load(
      url: string,
      container: Element,
      signal: AbortSignal
   ): Promise<LogoAnimation> {
      return loadLogoAnimation(url, container, signal);
   }
}

async function loadLogoAnimation(
   url: string,
   container: Element,
   signal: AbortSignal
): Promise<LogoAnimation> {
   const [response, player] = await Promise.all([
      fetch(url, { signal }),
      loadPlayer()
   ]);
   if (!response.ok) throw new Error('logo_animation_unavailable');
   const animationData = await readAnimation(
      new Uint8Array(await response.arrayBuffer())
   );
   if (signal.aborted) throw new Error('logo_animation_aborted');
   const { w, h } = animationData as { w?: unknown; h?: unknown };
   // Wide wordmarks keep their shape instead of shrinking into a square.
   if (typeof w === 'number' && typeof h === 'number' && w > 0 && h > 0) {
      (container as HTMLElement).style.aspectRatio = `${w} / ${h}`;
   }
   const animation = player.loadAnimation({
      container,
      renderer: 'svg',
      loop: false,
      autoplay: false,
      animationData
   });
   animation.goToAndStop(0, true);
   return animation;
}

async function loadPlayer(): Promise<LogoPlayer> {
   const module =
      // @ts-expect-error lottie-web does not publish declarations for its ESM build.
      await import('lottie-web/build/player/esm/lottie_light.min.js');
   return module.default as LogoPlayer;
}

async function readAnimation(bytes: Uint8Array): Promise<unknown> {
   const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
   if (!isZip) return JSON.parse(new TextDecoder().decode(bytes));
   const { unzipSync, strFromU8 } = await import('fflate');
   const files = unzipSync(bytes);
   const manifest = files['manifest.json']
      ? (JSON.parse(strFromU8(files['manifest.json'])) as DotLottieManifest)
      : undefined;
   const id = manifest?.initial?.animation ?? manifest?.animations?.[0]?.id;
   // Same selection as Teyf's loader, so the logo matches the builder preview.
   const path =
      Object.keys(files).find(
         name =>
            /^(?:animations|a)\//.test(name) &&
            !!id &&
            name.endsWith(`/${id}.json`)
      ) ??
      Object.keys(files).find(name =>
         /^(?:animations|a)\/.+\.json$/.test(name)
      );
   if (!path) throw new Error('logo_animation_empty');
   return JSON.parse(strFromU8(files[path]));
}
