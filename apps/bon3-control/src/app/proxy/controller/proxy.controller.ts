import { All, Controller, Get, Param, Req, Res } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CsrfExempt } from '../../auth/access/decorator/csrf-exempt.decorator';
import { Public } from '../../auth/access/decorator/public.decorator';
import { ProxyService } from '../service/proxy.service';
import type { ProxyRequest } from '../types/proxy.types';

@ApiTags('Portal / Service proxy')
@ApiCookieAuth('b3_access')
@CsrfExempt()
@Controller()
export class ProxyController {
   constructor(private readonly proxy: ProxyService) {}

   @Public()
   @Get('metadoc/:version/images/download/:refId')
   forwardPublicMetadocImageDownload(
      @Param() params: Record<string, string | undefined>,
      @Req() req: ProxyRequest,
      @Res() res: Response
   ): Promise<void> {
      return this.proxy.forwardPublicMetadocDownload(
         'images',
         params,
         req,
         res
      );
   }

   @Public()
   @Get('metadoc/:version/files/download/:refId')
   forwardPublicMetadocFileDownload(
      @Param() params: Record<string, string | undefined>,
      @Req() req: ProxyRequest,
      @Res() res: Response
   ): Promise<void> {
      return this.proxy.forwardPublicMetadocDownload('files', params, req, res);
   }

   @Public()
   @All(':microserviceKey/:version')
   forwardRoot(
      @Param() params: Record<string, string | undefined>,
      @Req() req: ProxyRequest,
      @Res() res: Response
   ): Promise<void> {
      return this.proxy.forward(params, req, res);
   }

   @Public()
   @All(':microserviceKey/:version/*path')
   forward(
      @Param() params: Record<string, string | undefined>,
      @Req() req: ProxyRequest,
      @Res() res: Response
   ): Promise<void> {
      return this.proxy.forward(params, req, res);
   }
}
