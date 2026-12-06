import type { ImageUploadFile } from '../types/image-asset.validation.types';
import { isSupportedImageAssetMetadata } from '@metabase-workspace/control/validators';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const JPEG_START = Buffer.from([255, 216, 255]);
const JPEG_END = Buffer.from([255, 217]);

export function isValidImageAsset(file: ImageUploadFile): boolean {
   if (!isSupportedImageAssetMetadata(file.originalname, file.mimetype)) {
      return false;
   }

   switch (file.mimetype.trim().toLowerCase()) {
      case 'image/png':
         return file.buffer
            .subarray(0, PNG_SIGNATURE.length)
            .equals(PNG_SIGNATURE);
      case 'image/webp':
         return (
            file.buffer.length >= 12 &&
            file.buffer.toString('ascii', 0, 4) === 'RIFF' &&
            file.buffer.toString('ascii', 8, 12) === 'WEBP'
         );
      case 'image/jpeg':
         return (
            file.buffer.length >= JPEG_START.length + JPEG_END.length &&
            file.buffer.subarray(0, JPEG_START.length).equals(JPEG_START) &&
            file.buffer.subarray(-JPEG_END.length).equals(JPEG_END)
         );
      case 'image/svg+xml':
         return isSafeSvg(file.buffer);
      case 'image/x-icon':
      case 'image/vnd.microsoft.icon':
         return isIco(file.buffer);
      default:
         return false;
   }
}

function isIco(buffer: Buffer): boolean {
   if (buffer.length < 6) return false;
   const count = buffer.readUInt16LE(4);
   if (
      buffer.readUInt16LE(0) !== 0 ||
      buffer.readUInt16LE(2) !== 1 ||
      count === 0 ||
      count > 256 ||
      buffer.length < 6 + count * 16
   ) {
      return false;
   }
   for (let index = 0; index < count; index += 1) {
      const entry = 6 + index * 16;
      const size = buffer.readUInt32LE(entry + 8);
      const offset = buffer.readUInt32LE(entry + 12);
      if (
         size === 0 ||
         offset < 6 + count * 16 ||
         offset + size > buffer.length
      ) {
         return false;
      }
   }
   return true;
}

function isSafeSvg(buffer: Buffer): boolean {
   const source = buffer
      .toString('utf8')
      .replace(/^\uFEFF/, '')
      .trimStart();
   if (!source || source.includes('\uFFFD')) return false;
   if (
      /<\s*(?:script|foreignObject)\b/i.test(source) ||
      /<\?xml-stylesheet\b/i.test(source) ||
      /<use\b[^>]*(?:href|xlink:href)\s*=\s*["']\s*data:/i.test(source) ||
      /\son[a-z]+\s*=/i.test(source) ||
      /(?:href|src)\s*=\s*["']\s*(?:javascript:|blob:|https?:|\/\/)/i.test(
         source
      ) ||
      /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(source)
   ) {
      return false;
   }

   const withoutPreamble = source
      .replace(/^<\?xml[\s\S]*?\?>\s*/i, '')
      .replace(/^(?:<!--[\s\S]*?-->\s*)+/, '');
   return (
      /^<svg(?:\s|\/?>)/i.test(withoutPreamble) &&
      (/<\/svg>\s*$/i.test(withoutPreamble) ||
         /<svg\b[^>]*\/>\s*$/i.test(withoutPreamble))
   );
}
