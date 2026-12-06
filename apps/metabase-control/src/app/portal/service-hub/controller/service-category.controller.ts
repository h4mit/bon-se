import { Controller, Get, Headers, Param, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthClaims } from '@metabase-workspace/control/contracts';
import { Public } from '../../../auth/access/decorator/public.decorator';
import { viewerClaims } from '../../common/helper/viewer-claims';
import { ServiceMenuService } from '../service/service-menu.service';

@ApiTags('Portal / Service categories')
@Controller('portal/:portalName/service-category')
export class ServiceCategoryController {
   constructor(private readonly menu: ServiceMenuService) {}

   @Public()
   @Get()
   list(
      @Req() request: { user?: AuthClaims },
      @Param('portalName') portalName: string,
      @Headers('x-channel') channel = 'web',
      @Headers('x-accept-language') lang = 'fa'
   ): Promise<unknown> {
      return this.menu.visibleMenu({
         portalName,
         lang,
         channel,
         claims: viewerClaims(request.user)
      });
   }
}
