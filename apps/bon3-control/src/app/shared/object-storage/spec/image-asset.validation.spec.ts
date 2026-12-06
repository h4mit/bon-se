import { isValidImageAsset } from '../helper/image-asset.validation';

describe('isValidImageAsset', () => {
   it.each([
      {
         originalname: 'logo.svg',
         mimetype: 'image/svg+xml',
         buffer: Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>'
         )
      },
      {
         originalname: 'compact.svg',
         mimetype: 'image/svg+xml',
         buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')
      },
      {
         originalname: 'logo.png',
         mimetype: 'image/png',
         buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0])
      },
      {
         originalname: 'logo.webp',
         mimetype: 'image/webp',
         buffer: Buffer.from('RIFF\u0004\u0000\u0000\u0000WEBPVP8 ', 'binary')
      },
      {
         originalname: 'logo.jpg',
         mimetype: 'image/jpeg',
         buffer: Buffer.from([255, 216, 255, 224, 0, 16, 255, 217])
      },
      {
         originalname: 'logo.jpeg',
         mimetype: 'image/jpeg',
         buffer: Buffer.from([255, 216, 255, 225, 0, 16, 255, 217])
      },
      {
         originalname: 'favicon.ico',
         mimetype: 'image/x-icon',
         buffer: validIco()
      }
   ])('accepts $mimetype with matching content', file => {
      expect(isValidImageAsset(file)).toBe(true);
   });

   it.each([
      {
         originalname: 'logo.jpg',
         mimetype: 'image/jpeg',
         buffer: Buffer.from([255, 216, 255, 224])
      },
      {
         originalname: 'logo.svg',
         mimetype: 'image/png',
         buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      },
      {
         originalname: 'logo.png',
         mimetype: 'image/png',
         buffer: Buffer.from('<svg></svg>')
      },
      {
         originalname: 'logo.svg',
         mimetype: 'image/svg+xml',
         buffer: Buffer.from('<svg><script>alert(1)</script></svg>')
      },
      {
         originalname: 'logo.svg',
         mimetype: 'image/svg+xml',
         buffer: Buffer.from('<svg onload="alert(1)"></svg>')
      },
      {
         originalname: 'logo.svg',
         mimetype: 'image/svg+xml',
         buffer: Buffer.from('<svg><image href="blob:unsafe"/></svg>')
      },
      {
         originalname: 'logo.svg',
         mimetype: 'image/svg+xml',
         buffer: Buffer.from(
            '<svg><use href="data:image/svg+xml,%3Csvg/%3E"/></svg>'
         )
      },
      {
         originalname: 'logo.svg',
         mimetype: 'image/svg+xml',
         buffer: Buffer.from(
            '<?xml-stylesheet href="data:text/xsl,unsafe"?><svg></svg>'
         )
      },
      {
         originalname: 'favicon.ico',
         mimetype: 'image/x-icon',
         buffer: Buffer.from([0, 0, 1, 0, 1, 0])
      }
   ])('rejects invalid or unsafe $originalname content', file => {
      expect(isValidImageAsset(file)).toBe(false);
   });
});

function validIco(): Buffer {
   const buffer = Buffer.alloc(23);
   buffer.writeUInt16LE(1, 2);
   buffer.writeUInt16LE(1, 4);
   buffer[6] = 16;
   buffer[7] = 16;
   buffer.writeUInt16LE(1, 10);
   buffer.writeUInt16LE(32, 12);
   buffer.writeUInt32LE(1, 14);
   buffer.writeUInt32LE(22, 18);
   buffer[22] = 1;
   return buffer;
}
