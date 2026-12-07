import { Controller, Get, Query } from '@nestjs/common';
import {
   ApiCookieAuth,
   ApiOkResponse,
   ApiOperation,
   ApiTags
} from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { AdministrativeHistoryQueryDto } from '../dto/administrative-history-query.dto';
import { AdministrativeHistoryService } from '../service/administrative-history.service';
import type { AdministrativeHistoryPage } from '../types/administrative-history.types';

@ApiTags('Admin / Audit history')
@ApiCookieAuth('b3_access')
@Controller('admin/audit')
export class AdministrativeHistoryController {
   constructor(private readonly history: AdministrativeHistoryService) {}

   @Get()
   @Permissions('admin.manage')
   @ApiOperation({
      summary:
         'Search internal administrative actions in descending record order'
   })
   @ApiOkResponse({
      description:
         'Up to 50 entries and an exclusive next cursor when more exist.'
   })
   search(
      @Query() query: AdministrativeHistoryQueryDto
   ): Promise<AdministrativeHistoryPage> {
      return this.history.search(query);
   }
}
