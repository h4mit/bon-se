import { TestBed } from '@angular/core/testing';
import { LogoAnimationLoader } from '@bon3/portal-runtime';
import { MobileNavMedia } from './mobile-nav-media';

describe('MobileNavMedia', () => {
   const asset = '/api/assets/019a02f4-c088-7e37-8ed4-961afe33862c';
   const animation = {
      setSpeed: jest.fn(),
      goToAndPlay: jest.fn(),
      addEventListener: jest.fn(),
      destroy: jest.fn()
   };
   const load = jest.fn();
   const initialMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

   beforeEach(() => {
      jest.clearAllMocks();
      load.mockResolvedValue(animation);
      TestBed.configureTestingModule({
         imports: [MobileNavMedia],
         providers: [{ provide: LogoAnimationLoader, useValue: { load } }]
      });
   });

   afterEach(() => {
      if (initialMedia)
         Object.defineProperty(window, 'matchMedia', initialMedia);
      else Reflect.deleteProperty(window, 'matchMedia');
   });

   async function create() {
      const fixture = TestBed.createComponent(MobileNavMedia);
      fixture.componentRef.setInput('icon', { animation: asset });
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();
      return fixture;
   }

   it('plays a loaded animation on activation and destroys it on unmount', async () => {
      Object.defineProperty(window, 'matchMedia', {
         configurable: true,
         value: () => ({ matches: false })
      });
      const fixture = await create();
      const [url, , signal] = load.mock.calls[0];
      expect(url).toBe(asset);
      expect(animation.setSpeed).toHaveBeenCalledWith(0.5);
      expect(animation.goToAndPlay).not.toHaveBeenCalled();
      fixture.componentInstance.play();
      expect(animation.goToAndPlay).toHaveBeenCalledWith(0, true);
      fixture.destroy();
      expect(signal.aborted).toBe(true);
      expect(animation.destroy).toHaveBeenCalledTimes(1);
   });

   it('keeps reduced-motion animations paused and shows an icon after a load failure', async () => {
      Object.defineProperty(window, 'matchMedia', {
         configurable: true,
         value: () => ({ matches: true })
      });
      const fixture = await create();
      fixture.componentInstance.play();
      expect(animation.goToAndPlay).not.toHaveBeenCalled();
      const handler = animation.addEventListener.mock.calls.find(
         ([name]) => name === 'data_failed'
      )?.[1];
      expect(handler).toBeDefined();
      handler();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('bon3-icon')).not.toBeNull();
   });
});
