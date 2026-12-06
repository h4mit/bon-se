import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Public } from '../../../auth/access/decorator/public.decorator';
import { ObjectStorageService } from '../../../shared/object-storage/service/object-storage.service';

const INLINE_CONTENT_TYPES = new Set([
   'image/jpeg',
   'image/png',
   'image/webp',
   'image/svg+xml',
   'image/x-icon',
   'image/vnd.microsoft.icon',
   'application/pdf',
   'application/zip+dotlottie'
]);
const JAVASCRIPT_CONTENT_TYPES = new Set([
   'application/javascript',
   'text/javascript'
]);

/**
 * Serves immutable portal assets to public portal channels.
 *
 * This must not live below /admin: external Portal Shell deployments cannot
 * reach internal admin routes, even when a handler itself is marked public.
 */
@ApiTags('Portal / Assets')
@Controller('assets')
export class PublicAssetController {
   constructor(private readonly storage: ObjectStorageService) {}

   @Public()
   @Get(':assetId')
   async asset(
      @Param('assetId') assetId: string,
      @Res() res: Response
   ): Promise<void> {
      const asset = await this.storage.read(assetId);
      const contentType = asset.contentType.toLowerCase();
      const inline =
         INLINE_CONTENT_TYPES.has(contentType) ||
         (asset.purpose.startsWith('widgets/') &&
            JAVASCRIPT_CONTENT_TYPES.has(contentType));
      res.setHeader('content-type', contentType);
      res.setHeader(
         'content-disposition',
         `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(asset.fileName)}`
      );
      if (asset.etag) res.setHeader('etag', asset.etag);
      res.setHeader('cache-control', 'public, max-age=31536000, immutable');
      res.setHeader('x-content-type-options', 'nosniff');
      if (contentType === 'image/svg+xml') {
         res.setHeader(
            'content-security-policy',
            "default-src 'self' data:; script-src 'none'; object-src 'none'; frame-src 'none'; connect-src 'none'; font-src 'self' data:; style-src 'unsafe-inline'; style-src-attr 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
         );
      } else if (contentType === 'application/pdf') {
         // The global API policy sets object-src 'none', which leaves Chromium's
         // built-in PDF viewer blank. PDFs keep only the clickjacking control.
         res.setHeader('content-security-policy', "frame-ancestors 'self'");
      } else if (!inline) {
         res.setHeader(
            'content-security-policy',
            "default-src 'none'; sandbox; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
         );
      }
      res.end(asset.body);
   }
}
