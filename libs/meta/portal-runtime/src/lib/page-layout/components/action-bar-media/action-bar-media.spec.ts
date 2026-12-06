import { TestBed } from '@angular/core/testing';
import type { ActionBarMediaSource } from '../../types/action-bar-media.types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionBarMedia } from './action-bar-media';
import { LogoAnimationLoader } from '../../services/logo-animation-loader.service';

describe('ActionBarMedia', () => {
   const animation = {
      goToAndPlay: vi.fn(),
      goToAndStop: vi.fn(),
      setSpeed: vi.fn(),
      addEventListener: vi.fn(),
      destroy: vi.fn()
   };

   const loadLogoAnimation = vi.fn();

   beforeEach(() => {
      vi.useFakeTimers();
      loadLogoAnimation.mockResolvedValue(animation);
      TestBed.configureTestingModule({
         providers: [
            {
               provide: LogoAnimationLoader,
               useValue: { load: loadLogoAnimation }
            }
         ]
      });
      Object.defineProperty(window, 'matchMedia', {
         configurable: true,
         value: () => ({ matches: false })
      });
   });

   afterEach(() => {
      vi.useRealTimers();
      vi.clearAllMocks();
   });

   async function create(logo: ActionBarMediaSource) {
      const fixture = TestBed.createComponent(ActionBarMedia);
      fixture.componentRef.setInput('media', logo);
      fixture.componentRef.setInput('label', 'متابانک');
      fixture.detectChanges();
      await vi.waitFor(() => fixture.whenStable());
      await Promise.resolve();
      return fixture;
   }

   it('shows a static logo as an image', async () => {
      const fixture = await create({ url: '/brand/logo.svg', type: 'static' });
      const img = (fixture.nativeElement as HTMLElement).querySelector('img');

      expect(img?.getAttribute('alt')).toBe('متابانک');
      expect(loadLogoAnimation).not.toHaveBeenCalled();
   });

   it('plays a Lottie logo slowly and replays it on the interval', async () => {
      const fixture = await create({
         url: '/api/assets/logo',
         type: 'lottie',
         replayIntervalSeconds: 6,
         speed: 0.5
      });

      expect(animation.setSpeed).toHaveBeenCalledWith(0.5);
      expect(animation.goToAndPlay).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(12_000);
      expect(animation.goToAndPlay).toHaveBeenCalledTimes(3);

      fixture.destroy();
      vi.advanceTimersByTime(12_000);
      expect(animation.destroy).toHaveBeenCalled();
      expect(animation.goToAndPlay).toHaveBeenCalledTimes(3);
   });

   it('keeps the first frame for reduced-motion users', async () => {
      Object.defineProperty(window, 'matchMedia', {
         configurable: true,
         value: () => ({ matches: true })
      });
      await create({
         url: '/api/assets/logo',
         type: 'lottie',
         replayIntervalSeconds: 6
      });
      vi.advanceTimersByTime(12_000);

      expect(animation.goToAndPlay).not.toHaveBeenCalled();
   });
});
