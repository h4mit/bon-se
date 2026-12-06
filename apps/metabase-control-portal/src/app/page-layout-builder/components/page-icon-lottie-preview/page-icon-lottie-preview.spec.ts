import { TestBed } from '@angular/core/testing';
import { strToU8, zipSync } from 'fflate';
import { PageIconLottiePreview } from './page-icon-lottie-preview';

describe('PageIconLottiePreview', () => {
   const animation = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      play: vi.fn(),
      stop: vi.fn(),
      goToAndStop: vi.fn(),
      goToAndPlay: vi.fn(),
      setSpeed: vi.fn(),
      destroy: vi.fn()
   };
   const loadAnimation = vi.fn(() => animation);
   const archive = zipSync({
      'manifest.json': strToU8(
         JSON.stringify({
            version: '1',
            animations: [{ id: 'main' }],
            activeAnimationId: 'main'
         })
      ),
      'animations/main.json': strToU8(JSON.stringify({ v: '5.0', layers: [] }))
   });

   beforeEach(() => {
      vi.clearAllMocks();
      window.lottie = { loadAnimation };
   });

   afterEach(() => {
      window.lottie = undefined;
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
   });

   async function create(src: string) {
      const fixture = TestBed.createComponent(PageIconLottiePreview);
      fixture.componentRef.setInput('src', src);
      fixture.componentRef.setInput('label', 'Icon preview');
      fixture.componentRef.setInput('errorText', 'Preview unavailable');
      await fixture.whenStable();
      return fixture;
   }

   it('disposes the previous animation when its URL changes and on exit', async () => {
      vi.stubGlobal(
         'fetch',
         vi.fn().mockResolvedValue({
            ok: true,
            arrayBuffer: async () => Uint8Array.from(archive).buffer
         })
      );
      const fixture = await create('/api/assets/first');
      await vi.waitFor(() => expect(loadAnimation).toHaveBeenCalledTimes(1));
      expect(loadAnimation).toHaveBeenCalledWith(
         expect.objectContaining({ loop: false, autoplay: true })
      );

      fixture.componentRef.setInput('src', '/api/assets/second');
      await fixture.whenStable();
      await vi.waitFor(() => expect(loadAnimation).toHaveBeenCalledTimes(2));
      expect(animation.destroy).toHaveBeenCalledTimes(1);

      fixture.destroy();
      expect(animation.destroy).toHaveBeenCalledTimes(2);
   });

   it('shows a fallback when the archive cannot be loaded', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
      const fixture = await create('/api/assets/missing');

      await vi.waitFor(async () => {
         await fixture.whenStable();
         expect(
            (fixture.nativeElement as HTMLElement).querySelector(
               '[role="status"]'
            )?.textContent
         ).toContain('Preview unavailable');
      });
      fixture.destroy();
      expect(loadAnimation).not.toHaveBeenCalled();
   });

   it('rejects oversized expanded archives before rendering', async () => {
      const bomb = zipSync({
         'manifest.json': strToU8(
            JSON.stringify({ version: '2', animations: [{ id: 'main' }] })
         ),
         'a/main.json': new Uint8Array(2 * 1024 * 1024 + 1)
      });
      vi.stubGlobal(
         'fetch',
         vi.fn().mockResolvedValue({
            ok: true,
            arrayBuffer: async () => Uint8Array.from(bomb).buffer
         })
      );

      const fixture = await create('/api/assets/bomb');
      await vi.waitFor(() =>
         expect(
            (fixture.nativeElement as HTMLElement).querySelector(
               '[role="status"]'
            )?.textContent
         ).toContain('Preview unavailable')
      );
      fixture.destroy();
      expect(loadAnimation).not.toHaveBeenCalled();
   });

   it('plays the animation the portal navigation selects', async () => {
      const twoAnimations = zipSync({
         'manifest.json': strToU8(
            JSON.stringify({
               version: '2',
               animations: [{ id: 'first' }, { id: 'second' }],
               initial: { animation: 'second' }
            })
         ),
         'a/first.json': strToU8(JSON.stringify({ nm: 'first' })),
         'a/second.json': strToU8(JSON.stringify({ nm: 'second' }))
      });
      vi.stubGlobal(
         'fetch',
         vi.fn().mockResolvedValue({
            ok: true,
            arrayBuffer: async () => Uint8Array.from(twoAnimations).buffer
         })
      );
      const fixture = await create('/api/assets/two');
      await vi.waitFor(() =>
         expect(loadAnimation).toHaveBeenCalledWith(
            expect.objectContaining({ animationData: { nm: 'second' } })
         )
      );
      fixture.destroy();
   });

   it('reports player errors to the editor', async () => {
      vi.stubGlobal(
         'fetch',
         vi.fn().mockResolvedValue({
            ok: true,
            arrayBuffer: async () => Uint8Array.from(archive).buffer
         })
      );
      const fixture = await create('/api/assets/broken');
      const failed = vi.fn();
      fixture.componentInstance.previewFailed.subscribe(failed);
      await vi.waitFor(() => expect(loadAnimation).toHaveBeenCalledOnce());

      const errorListener = animation.addEventListener.mock.calls.find(
         call => call[0] === 'error'
      )?.[1] as (() => void) | undefined;
      errorListener?.();
      await fixture.whenStable();
      expect(
         (fixture.nativeElement as HTMLElement).querySelector('[role="status"]')
            ?.textContent
      ).toContain('Preview unavailable');
      expect(failed).toHaveBeenCalledOnce();

      fixture.destroy();
      expect(animation.removeEventListener).toHaveBeenCalledWith(
         'error',
         expect.any(Function)
      );
   });
});
