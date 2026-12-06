/** The lottie-web `AnimationItem` members the action-bar logo uses. */
export interface LogoAnimation {
   goToAndPlay(value: number, isFrame?: boolean): void;
   goToAndStop(value: number, isFrame?: boolean): void;
   setSpeed(speed: number): void;
   addEventListener(name: 'data_failed' | 'error', handler: () => void): void;
   destroy(): void;
}

export interface LogoPlayer {
   loadAnimation(options: {
      container: Element;
      renderer: 'svg';
      loop: boolean;
      autoplay: boolean;
      animationData: unknown;
   }): LogoAnimation;
}

export interface DotLottieManifest {
   animations?: { id: string }[];
   initial?: { animation?: string };
}

/** An image or Lottie shown in the action bar. */
export interface ActionBarMediaSource {
   url: string;
   type: 'static' | 'lottie';
   replayIntervalSeconds?: number;
   speed?: number;
}
