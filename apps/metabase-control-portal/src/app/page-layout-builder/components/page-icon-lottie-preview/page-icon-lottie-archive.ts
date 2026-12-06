import { unzip, unzipSync, type Unzipped } from 'fflate';
import { createDotLottieArchiveInspector } from '@metabase-workspace/control/validators';

export function unpackPageIconArchive(
   bytes: Uint8Array,
   abortSignal: AbortSignal
): Promise<Unzipped> {
   validateArchiveMetadata(bytes);
   return new Promise<Unzipped>((resolve, reject) => {
      const terminate = unzip(bytes, (error, files) => {
         abortSignal.removeEventListener('abort', abort);
         if (error) {
            reject(error);
         } else {
            resolve(files);
         }
      });
      const abort = () => {
         terminate();
         reject(new DOMException('Aborted', 'AbortError'));
      };
      if (abortSignal.aborted) {
         abort();
      } else {
         abortSignal.addEventListener('abort', abort, { once: true });
      }
   });
}

function validateArchiveMetadata(bytes: Uint8Array): void {
   const inspector = createDotLottieArchiveInspector();
   unzipSync(bytes, {
      filter: entry => {
         inspector.inspect(entry);
         return false;
      }
   });
   if (!inspector.hasEntry('manifest.json')) {
      throw new Error('invalid_dotlottie_manifest');
   }
}
