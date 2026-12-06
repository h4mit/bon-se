import { detectRuntimeChannel } from './runtime-channel';

/** The native app does not pinch-zoom; browsers keep zoom for accessibility. */
export function disableNativeViewportZoom(): void {
   const channel = detectRuntimeChannel();
   const viewport = document.querySelector('meta[name="viewport"]');
   if (viewport && (channel === 'android' || channel === 'ios')) {
      viewport.setAttribute(
         'content',
         `${viewport.getAttribute('content')}, maximum-scale=1, user-scalable=no`
      );
   }
}
