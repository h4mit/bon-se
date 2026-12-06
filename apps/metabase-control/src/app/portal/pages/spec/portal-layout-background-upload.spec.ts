import { BadRequestException } from '@nestjs/common';
import { PortalLayoutAdminController } from '../controller/portal-layout.admin.controller';
import type { PortalLayoutService } from '../service/portal-layout.service';
import type { PagePreviewTokenService } from '../service/page-preview-token.service';
import type { ObjectStorageService } from '../../../shared/object-storage/service/object-storage.service';

describe('page background upload', () => {
   const storage = {
      uploadFile: jest.fn()
   };
   const controller = new PortalLayoutAdminController(
      {} as PortalLayoutService,
      storage as unknown as ObjectStorageService,
      {} as PagePreviewTokenService
   );
   const svg = (content: string) => ({
      originalname: 'version.svg',
      mimetype: 'image/svg+xml',
      buffer: Buffer.from(content)
   });

   beforeEach(() => {
      storage.uploadFile.mockReset().mockResolvedValue({ key: 'file-key' });
   });

   it('sends a safe SVG through the Metadoc file path', async () => {
      const file = svg(
         '<svg xmlns="http://www.w3.org/2000/svg"><defs><path id="a" d="M0 0"/></defs><use href="#a"/></svg>'
      );

      await expect(
         controller.uploadBackground('metabank', 'dashboard', file)
      ).resolves.toEqual({ key: 'file-key' });
      expect(storage.uploadFile).toHaveBeenCalledWith(
         'page-backgrounds/metabank/dashboard',
         file
      );
   });

   it('sends raster images through the same file path', async () => {
      const file = {
         originalname: 'background.png',
         mimetype: 'image/png',
         buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      };

      await controller.uploadBackground('metabank', 'dashboard', file);

      expect(storage.uploadFile).toHaveBeenCalledWith(
         'page-backgrounds/metabank/dashboard',
         file
      );
   });

   it.each([
      svg('<svg><script>alert(1)</script></svg>'),
      { ...svg('<svg onload="alert(1)"></svg>'), mimetype: 'IMAGE/SVG+XML' },
      { ...svg('<svg></svg>'), mimetype: 'text/plain' }
   ])('rejects an unsafe or non-image file', async file => {
      await expect(
         controller.uploadBackground('metabank', 'dashboard', file)
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storage.uploadFile).not.toHaveBeenCalled();
   });

   it('rejects a request without a file', async () => {
      await expect(
         controller.uploadBackground('metabank', 'dashboard')
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storage.uploadFile).not.toHaveBeenCalled();
   });
});
