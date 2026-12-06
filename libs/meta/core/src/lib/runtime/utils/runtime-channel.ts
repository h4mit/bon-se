import type {
   RuntimeChannel,
   CapacitorRuntime
} from '../types/runtime-config.types';

export function detectRuntimeChannel(): RuntimeChannel {
   const capacitor = (globalThis as { Capacitor?: CapacitorRuntime }).Capacitor;
   if (capacitor?.isNativePlatform?.()) {
      const platform = capacitor.getPlatform?.();
      if (platform === 'android' || platform === 'ios') return platform;
   }
   if (
      typeof globalThis.matchMedia === 'function' &&
      globalThis.matchMedia('(display-mode: standalone)').matches
   ) {
      return 'pwa';
   }
   return 'web';
}
