import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { PortalActivityRepository } from '../../activity/repository/portal-activity.repository';
import { IntentDto } from '../dto/intent.dto';
import { IntentRepository } from '../repository/intent.repository';

@ApiTags('Portal / Pages and menus')
@ApiCookieAuth('b3_access')
@Controller(':lang/:portalName/intent')
export class PortalIntentController {
   constructor(
      private readonly intents: IntentRepository,
      private readonly activity: PortalActivityRepository
   ) {}

   @Permissions('intent.publish')
   @Post()
   async publish(
      @Param('portalName') portalName: string,
      @Body() dto: IntentDto
   ): Promise<unknown> {
      await this.intents.publish(dto.action, portalName, dto.payload);
      await this.activity.track(portalName, 'intent', dto.action);
      return { ok: true };
   }

   @Permissions('pages.read')
   @Get()
   async list(@Param('portalName') portalName: string): Promise<unknown> {
      return this.intents.listBySource(portalName);
   }
}
