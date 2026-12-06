import type { Response } from 'express';
import { PublicAssetController } from '../controller/public-asset.controller';

describe('PublicAssetController', () => {
   const storage = { read: jest.fn() };
   const controller = new PublicAssetController(storage as never);
   const setHeader = jest.fn();
   const end = jest.fn();
   const response = { setHeader, end } as unknown as Response;

   beforeEach(() => jest.clearAllMocks());

   it('serves SVG with a Firefox-compatible restrictive policy', async () => {
      storage.read.mockResolvedValue({
         body: Buffer.from('<svg><use href="#mark"/></svg>'),
         contentType: 'image/svg+xml',
         fileName: 'mark.svg',
         purpose: 'portal-logos/demo'
      });

      await controller.asset('7f7a9b4c-940b-4de2-9ae2-1acc17e4a778', response);

      expect(setHeader).toHaveBeenCalledWith('content-type', 'image/svg+xml');
      expect(setHeader).toHaveBeenCalledWith(
         'content-security-policy',
         expect.stringContaining("default-src 'self' data:")
      );
      expect(setHeader).toHaveBeenCalledWith(
         'content-security-policy',
         expect.stringContaining("script-src 'none'")
      );
      expect(end).toHaveBeenCalledWith(
         Buffer.from('<svg><use href="#mark"/></svg>')
      );
   });

   it('keeps PDFs viewable in the browser while blocking foreign framing', async () => {
      storage.read.mockResolvedValue({
         body: Buffer.from('%PDF-1.7'),
         contentType: 'application/pdf',
         fileName: 'terms.pdf',
         purpose: 'documents/demo'
      });

      await controller.asset('7f7a9b4c-940b-4de2-9ae2-1acc17e4a778', response);

      expect(setHeader).toHaveBeenCalledWith(
         'content-security-policy',
         "frame-ancestors 'self'"
      );
   });

   it('does not attach an SVG document policy to raster images', async () => {
      storage.read.mockResolvedValue({
         body: Buffer.from('png'),
         contentType: 'image/png',
         fileName: 'mark.png',
         purpose: 'portal-logos/demo'
      });

      await controller.asset('7f7a9b4c-940b-4de2-9ae2-1acc17e4a778', response);

      expect(setHeader).not.toHaveBeenCalledWith(
         'content-security-policy',
         expect.anything()
      );
   });

   it('serves .lottie with the stored MIME and nosniff', async () => {
      const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
      storage.read.mockResolvedValue({
         body: bytes,
         contentType: 'application/zip+dotlottie',
         fileName: 'icon.lottie',
         purpose: 'page-icons/demo/home'
      });

      await controller.asset('7f7a9b4c-940b-4de2-9ae2-1acc17e4a778', response);

      expect(setHeader).toHaveBeenCalledWith(
         'content-type',
         'application/zip+dotlottie'
      );
      expect(setHeader).toHaveBeenCalledWith(
         'x-content-type-options',
         'nosniff'
      );
      expect(setHeader).toHaveBeenCalledWith(
         'content-disposition',
         "inline; filename*=UTF-8''icon.lottie"
      );
      expect(end).toHaveBeenCalledWith(bytes);
   });

   it.each(['text/html', 'application/javascript'])(
      'forces potentially executable %s assets to download with a restrictive policy',
      async contentType => {
         storage.read.mockResolvedValue({
            body: Buffer.from('payload'),
            contentType,
            fileName: 'payload.txt',
            purpose: 'page-icons/demo/home'
         });

         await controller.asset(
            '7f7a9b4c-940b-4de2-9ae2-1acc17e4a778',
            response
         );

         expect(setHeader).toHaveBeenCalledWith(
            'content-disposition',
            "attachment; filename*=UTF-8''payload.txt"
         );
         expect(setHeader).toHaveBeenCalledWith(
            'content-security-policy',
            expect.stringContaining("default-src 'none'")
         );
      }
   );

   it('keeps validated widget JavaScript executable', async () => {
      storage.read.mockResolvedValue({
         body: Buffer.from('customElements.define("demo-widget", class {})'),
         contentType: 'text/javascript',
         fileName: 'widget.js',
         purpose: 'widgets/demo/1.0.0'
      });

      await controller.asset('7f7a9b4c-940b-4de2-9ae2-1acc17e4a778', response);

      expect(setHeader).toHaveBeenCalledWith(
         'content-disposition',
         "inline; filename*=UTF-8''widget.js"
      );
   });
});
