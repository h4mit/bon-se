import { disableNativeViewportZoom } from './native-viewport';

describe('disableNativeViewportZoom', () => {
   const initial = 'width=device-width, initial-scale=1, viewport-fit=cover';
   let viewport: HTMLMetaElement;

   beforeEach(() => {
      viewport = document.createElement('meta');
      viewport.name = 'viewport';
      viewport.content = initial;
      document.head.append(viewport);
   });

   afterEach(() => {
      viewport.remove();
      delete (globalThis as { Capacitor?: unknown }).Capacitor;
   });

   it.each(['android', 'ios'])('disables zoom on %s', platform => {
      (globalThis as { Capacitor?: unknown }).Capacitor = {
         isNativePlatform: () => true,
         getPlatform: () => platform
      };

      disableNativeViewportZoom();

      expect(viewport.content).toBe(
         `${initial}, maximum-scale=1, user-scalable=no`
      );
   });

   it('keeps zoom in a browser', () => {
      disableNativeViewportZoom();

      expect(viewport.content).toBe(initial);
   });
});
