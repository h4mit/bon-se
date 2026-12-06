import {
   Body,
   Controller,
   Delete,
   Get,
   Param,
   Patch,
   Post,
   Put
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { ActiveDto, ServiceCategoryDto } from '../dto/service-hub.dto';
import { ServiceCategoryFacade } from '../facade/service-category.facade';

@ApiTags('Admin / Service categories')
@ApiCookieAuth('b3_access')
@Controller('admin/service-category')
export class ServiceCategoryAdminController {
   constructor(private readonly categories: ServiceCategoryFacade) {}

   @Permissions('pages.read')
   @Get(':portalName')
   list(@Param('portalName') portalName: string): unknown {
      return this.categories.list(portalName);
   }

   @Permissions('pages.write', 'widgets.write')
   @Put(':portalName/:key')
   async update(
      @Param('portalName') portalName: string,
      @Param('key') key: string,
      @Body() dto: ServiceCategoryDto
   ): Promise<unknown> {
      return this.categories.save(portalName, key, dto);
   }

   @Permissions('pages.write', 'widgets.write')
   @Post(':portalName')
   async create(
      @Param('portalName') portalName: string,
      @Body() dto: ServiceCategoryDto
   ): Promise<unknown> {
      return this.categories.save(portalName, dto.key, dto);
   }

   @Permissions('pages.write')
   @Delete(':portalName/:key')
   async remove(
      @Param('portalName') portalName: string,
      @Param('key') key: string
   ): Promise<unknown> {
      return this.categories.remove(portalName, key);
   }

   @Permissions('pages.write')
   @Patch(':portalName/:key/active')
   setActive(
      @Param('portalName') portalName: string,
      @Param('key') key: string,
      @Body() dto: ActiveDto
   ): Promise<unknown> {
      return this.categories.setActive(portalName, key, dto.isActive);
   }
}
