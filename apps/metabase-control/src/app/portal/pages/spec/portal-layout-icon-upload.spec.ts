import {
   BadRequestException,
   ForbiddenException,
   type ExecutionContext
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../../../auth/access/guard/permissions.guard';
import { PortalLayoutAdminController } from '../controller/portal-layout.admin.controller';
import type { PortalLayoutService } from '../service/portal-layout.service';
import type { PagePreviewTokenService } from '../service/page-preview-token.service';
import type { ObjectStorageService } from '../../../shared/object-storage/service/object-storage.service';
import { ApplicationError } from '../../../shared/errors/application-error';
import { strToU8, zipSync } from 'fflate';

describe('page icon upload', () => {
   const storage = {
      uploadFile: jest.fn()
   };
   const controller = new PortalLayoutAdminController(
      {} as PortalLayoutService,
      storage as unknown as ObjectStorageService,
      {} as PagePreviewTokenService
   );
   const image = {
      originalname: 'icon.png',
      mimetype: 'image/png',
      buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
   };
   const animationJson = (overrides: Record<string, unknown> = {}) =>
      strToU8(
         JSON.stringify({
            v: '5.12.2',
            fr: 30,
            ip: 0,
            op: 60,
            w: 24,
            h: 24,
            layers: [{ ty: 4 }],
            ...overrides
         })
      );
   const lottieFile = (files: Record<string, Uint8Array>) => ({
      originalname: 'icon.lottie',
      mimetype: 'application/zip',
      buffer: Buffer.from(zipSync(files))
   });
   const manifest = (animations: string[], version = '2') =>
      strToU8(
         JSON.stringify({
            version,
            animations: animations.map(id => ({ id }))
         })
      );
   const lottie = {
      originalname: 'icon.lottie',
      mimetype: 'application/octet-stream',
      buffer: Buffer.from(
         zipSync({
            'manifest.json': strToU8(
               JSON.stringify({
                  version: '2',
                  animations: [{ id: 'main' }],
                  initial: { animation: 'main' }
               })
            ),
            'a/main.json': animationJson()
         })
      )
   };

   beforeEach(() => {
      storage.uploadFile.mockReset().mockResolvedValue({ key: 'file-key' });
   });

   it('rejects a request without an icon file', async () => {
      await expect(
         controller.uploadIcon('demo', 'home', undefined)
      ).rejects.toThrow(BadRequestException);
      expect(storage.uploadFile).not.toHaveBeenCalled();
   });

   it('sends image icons through the Metadoc file path', async () => {
      await expect(
         controller.uploadIcon('demo', 'home', image)
      ).resolves.toEqual({ key: 'file-key' });
      expect(storage.uploadFile).toHaveBeenCalledWith(
         'page-icons/demo/home',
         image
      );
   });

   it('sends .lottie with canonical MIME through the same file path', async () => {
      await expect(
         controller.uploadIcon('demo', 'home', lottie)
      ).resolves.toEqual({ key: 'file-key' });
      expect(storage.uploadFile).toHaveBeenCalledWith(
         'page-icons/demo/home',
         expect.objectContaining({
            originalname: 'icon.lottie',
            mimetype: 'application/zip+dotlottie'
         })
      );
   });

   it.each([
      {
         originalname: 'payload.html',
         mimetype: 'text/html',
         buffer: Buffer.from('<script src="/api/assets/payload.js"></script>')
      },
      {
         originalname: 'payload.js',
         mimetype: 'application/javascript',
         buffer: Buffer.from('fetch("/api/admin/page-layout")')
      },
      {
         originalname: 'fake.lottie',
         mimetype: 'application/zip',
         buffer: Buffer.from('not-a-zip')
      }
   ])('rejects non-image and malformed DotLottie files', async file => {
      await expect(controller.uploadIcon('demo', 'home', file)).rejects.toThrow(
         BadRequestException
      );
      expect(storage.uploadFile).not.toHaveBeenCalled();
   });

   it('accepts a v1 archive whose image assets are embedded data URIs', async () => {
      await expect(
         controller.uploadIcon(
            'demo',
            'home',
            lottieFile({
               'manifest.json': manifest(['main'], '1'),
               'animations/main.json': animationJson({
                  assets: [
                     {
                        id: 'img',
                        e: 1,
                        p: 'data:image/png;base64,iVBORw0KGgo='
                     }
                  ]
               })
            })
         )
      ).resolves.toEqual({ key: 'file-key' });
   });

   it.each<{ name: string; files: Record<string, Uint8Array> }>([
      {
         name: 'an animation without frame rate, size or frame range',
         files: {
            'manifest.json': manifest(['main']),
            'a/main.json': strToU8(JSON.stringify({ v: 'garbage', layers: [] }))
         }
      },
      {
         name: 'an animation whose last frame is not after the first',
         files: {
            'manifest.json': manifest(['main']),
            'a/main.json': animationJson({ ip: 10, op: 10 })
         }
      },
      {
         name: 'more than one animation, which Teyf cannot select',
         files: {
            'manifest.json': manifest(['first', 'second']),
            'a/first.json': animationJson(),
            'a/second.json': animationJson()
         }
      },
      {
         name: 'packaged image files, which Teyf does not load',
         files: {
            'manifest.json': manifest(['main']),
            'a/main.json': animationJson({
               assets: [{ id: 'img', u: 'i/', p: 'icon.png' }]
            }),
            'i/icon.png': new Uint8Array([137, 80, 78, 71])
         }
      },
      {
         name: 'an asset that points outside the animation',
         files: {
            'manifest.json': manifest(['main']),
            'a/main.json': animationJson({
               assets: [{ id: 'img', u: 'https://cdn.example/', p: 'icon.png' }]
            })
         }
      }
   ])('rejects $name', async ({ files }) => {
      await expect(
         controller.uploadIcon('demo', 'home', lottieFile(files))
      ).rejects.toThrow(BadRequestException);
      expect(storage.uploadFile).not.toHaveBeenCalled();
   });

   it('rejects a DotLottie archive whose expanded content exceeds the limit', async () => {
      const bomb = {
         originalname: 'bomb.lottie',
         mimetype: 'application/zip',
         buffer: Buffer.from(
            zipSync({
               'manifest.json': strToU8(
                  JSON.stringify({ version: '2', animations: [{ id: 'main' }] })
               ),
               'a/main.json': new Uint8Array(2 * 1024 * 1024 + 1)
            })
         )
      };

      await expect(controller.uploadIcon('demo', 'home', bomb)).rejects.toThrow(
         BadRequestException
      );
      expect(storage.uploadFile).not.toHaveBeenCalled();
   });

   it('requires pages.write at the upload route for unauthenticated and unauthorized callers', () => {
      const guard = new PermissionsGuard(new Reflector());
      const context = (permissions?: string[]): ExecutionContext =>
         ({
            getHandler: () => PortalLayoutAdminController.prototype.uploadIcon,
            getClass: () => PortalLayoutAdminController,
            switchToHttp: () => ({
               getRequest: () => (permissions ? { user: { permissions } } : {})
            })
         }) as unknown as ExecutionContext;

      expect(() => guard.canActivate(context())).toThrow(ForbiddenException);
      expect(() => guard.canActivate(context(['pages.read']))).toThrow(
         ForbiddenException
      );
      expect(guard.canActivate(context(['pages.write']))).toBe(true);
   });

   it('preserves the stable Metadoc failure without storing an icon reference', async () => {
      const failure = new ApplicationError('metadoc_timeout', 'timeout');
      storage.uploadFile.mockRejectedValueOnce(failure);

      await expect(controller.uploadIcon('demo', 'home', lottie)).rejects.toBe(
         failure
      );
      expect(storage.uploadFile).toHaveBeenCalledTimes(1);
   });
});
