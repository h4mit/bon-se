import { strFromU8, unzipSync } from 'fflate';
import {
   createDotLottieArchiveInspector,
   isRecord
} from '@bon3/control-validators';
import { isValidImageAsset } from '../../../shared/object-storage/helper/image-asset.validation';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';

export const PAGE_ICON_LOTTIE_CONTENT_TYPE = 'application/zip+dotlottie';

const LOTTIE_MIME_TYPES = new Set([
   PAGE_ICON_LOTTIE_CONTENT_TYPE,
   'application/zip',
   'application/x-zip-compressed',
   'application/octet-stream'
]);
const SAFE_ID = /^[A-Za-z0-9._ -]+$/;
// The portal decodes only the archive's animation JSON, so packaged image or
// font files would never reach the runtime icon even if the preview showed them.
const PACKAGED_ASSET_PATH = /^(?:images|i|fonts|f)\//i;

export function validatePageIconFile(
   file: StoredUploadFile
): StoredUploadFile | undefined {
   if (!/\.lottie$/i.test(file.originalname)) {
      return isValidImageAsset(file) ? file : undefined;
   }
   if (
      !LOTTIE_MIME_TYPES.has(file.mimetype.trim().toLowerCase()) ||
      !isValidDotLottie(file.buffer)
   ) {
      return undefined;
   }
   return { ...file, mimetype: PAGE_ICON_LOTTIE_CONTENT_TYPE };
}

function isValidDotLottie(buffer: Buffer): boolean {
   try {
      const inspector = createDotLottieArchiveInspector();
      let packagesAssets = false;
      const files = unzipSync(buffer, {
         filter: entry => {
            inspector.inspect(entry);
            packagesAssets ||= PACKAGED_ASSET_PATH.test(entry.name);
            return (
               entry.name === 'manifest.json' ||
               /^(?:animations|a)\/.+\.json$/i.test(entry.name)
            );
         }
      });
      return !packagesAssets && validateContents(files, inspector);
   } catch {
      return false;
   }
}

function validateContents(
   files: Record<string, Uint8Array>,
   inspector: ReturnType<typeof createDotLottieArchiveInspector>
): boolean {
   const manifestBytes = files['manifest.json'];
   if (!manifestBytes) return false;
   const manifest = JSON.parse(strFromU8(manifestBytes)) as unknown;
   if (!isRecord(manifest) || !Array.isArray(manifest['animations'])) {
      return false;
   }
   const version = manifest['version'];
   const animations = manifest['animations'];
   // One animation keeps the stored icon unambiguous. The navigation loader does not use
   // v1 `activeAnimationId`, so a multi-animation archive could play another one.
   if ((version !== '1' && version !== '2') || animations.length !== 1) {
      return false;
   }

   const ids = new Set<string>();
   for (const animation of animations) {
      if (!isRecord(animation)) return false;
      const id = animation['id'];
      if (
         typeof id !== 'string' ||
         !SAFE_ID.test(id) ||
         ids.has(id) ||
         !inspector.hasEntry(
            `${version === '1' ? 'animations' : 'a'}/${id}.json`
         ) ||
         !isLottieAnimation(
            files[`${version === '1' ? 'animations' : 'a'}/${id}.json`]
         )
      ) {
         return false;
      }
      ids.add(id);
   }
   const initialId =
      version === '1'
         ? manifest['activeAnimationId']
         : isRecord(manifest['initial'])
           ? manifest['initial']['animation']
           : undefined;
   return (
      initialId === undefined ||
      (typeof initialId === 'string' && ids.has(initialId))
   );
}

function isLottieAnimation(bytes: Uint8Array | undefined): boolean {
   if (!bytes) return false;
   const animation = JSON.parse(strFromU8(bytes)) as unknown;
   if (!isRecord(animation)) return false;
   const { v, fr, ip, op, w, h, layers, assets } = animation;
   return (
      typeof v === 'string' &&
      /^\d+\.\d+(?:\.\d+)?$/.test(v) &&
      isPositive(fr) &&
      isFiniteNumber(ip) &&
      isFiniteNumber(op) &&
      op > ip &&
      isPositive(w) &&
      isPositive(h) &&
      Array.isArray(layers) &&
      layers.length > 0 &&
      layers.every(isRecord) &&
      (assets === undefined ||
         (Array.isArray(assets) && assets.every(isEmbeddedAsset)))
   );
}

/** Image assets must be inline data URIs; the renderer does not resolve archive or remote paths. */
function isEmbeddedAsset(asset: unknown): boolean {
   return (
      isRecord(asset) &&
      (asset['p'] === undefined ||
         (asset['e'] === 1 &&
            typeof asset['p'] === 'string' &&
            /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(asset['p'])))
   );
}

function isFiniteNumber(value: unknown): value is number {
   return typeof value === 'number' && Number.isFinite(value);
}

function isPositive(value: unknown): value is number {
   return isFiniteNumber(value) && value > 0;
}
