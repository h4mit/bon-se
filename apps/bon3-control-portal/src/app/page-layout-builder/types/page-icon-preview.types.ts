import type { AnimationConfigWithData, AnimationItem } from 'lottie-web';

type PageIconAnimation = Pick<
   AnimationItem,
   | 'addEventListener'
   | 'removeEventListener'
   | 'goToAndPlay'
   | 'setSpeed'
   | 'destroy'
>;

export interface PageIconPreview {
   animation: PageIconAnimation;
}

declare global {
   interface Window {
      lottie?: {
         loadAnimation(config: AnimationConfigWithData): PageIconAnimation;
      };
   }
}
