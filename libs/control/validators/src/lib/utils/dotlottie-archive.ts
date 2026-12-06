import type {
   DotLottieArchiveInspector,
   DotLottieEntryMetadata
} from '../types/dotlottie-archive.types';

export const DOT_LOTTIE_LIMITS = {
   entryCount: 100,
   uncompressedBytes: 10 * 1024 * 1024,
   entryBytes: 5 * 1024 * 1024,
   manifestBytes: 64 * 1024,
   animationBytes: 2 * 1024 * 1024
} as const;

const SAFE_ENTRY_PATH =
   /^(?:manifest\.json|(?:animations|a)\/[A-Za-z0-9._ -]+\.json|(?:images|i)\/[A-Za-z0-9._ -]+\.(?:png|jpe?g|webp|gif|svg)|(?:themes|t|states|s)\/[A-Za-z0-9._ -]+\.json|(?:fonts|f)\/[A-Za-z0-9._ -]+\.(?:ttf|otf|woff2?))$/i;
const SAFE_DIRECTORY_PATH =
   /^(?:animations|a|images|i|themes|t|states|s|fonts|f)\/$/i;
const ANIMATION_PATH = /^(?:animations|a)\/.+\.json$/i;

export function createDotLottieArchiveInspector(): DotLottieArchiveInspector {
   const names = new Set<string>();
   let entryCount = 0;
   let uncompressedBytes = 0;

   return {
      inspect(entry: DotLottieEntryMetadata): void {
         entryCount += 1;
         uncompressedBytes += entry.originalSize;
         if (
            (!SAFE_ENTRY_PATH.test(entry.name) &&
               !SAFE_DIRECTORY_PATH.test(entry.name)) ||
            names.has(entry.name) ||
            entryCount > DOT_LOTTIE_LIMITS.entryCount ||
            entry.originalSize > DOT_LOTTIE_LIMITS.entryBytes ||
            uncompressedBytes > DOT_LOTTIE_LIMITS.uncompressedBytes ||
            (entry.name === 'manifest.json' &&
               entry.originalSize > DOT_LOTTIE_LIMITS.manifestBytes) ||
            (ANIMATION_PATH.test(entry.name) &&
               entry.originalSize > DOT_LOTTIE_LIMITS.animationBytes)
         ) {
            throw new Error('invalid_dotlottie_archive');
         }
         names.add(entry.name);
      },
      hasEntry(name: string): boolean {
         return names.has(name);
      }
   };
}
