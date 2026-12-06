import {
   Body,
   Controller,
   Get,
   Header,
   Param,
   Post,
   Query
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
   PortalEvent,
   PortalEventPage
} from '@metabase-workspace/control/contracts';
import { Permissions } from '../../auth/access/decorator/permissions.decorator';
import {
   CommunicationQueryDto,
   CommunicationTargetDto,
   CreateNotificationDto
} from '../dto/communications.dto';
import { CommunicationService } from '../service/communication.service';
import { AgentMessageDto } from '../dto/agent-message.dto';

@ApiTags('Admin / Communications')
@ApiCookieAuth('mb_access')
@Permissions('admin.manage')
@Controller('admin/communications/:portalName/:userId')
export class CommunicationAdminController {
   constructor(private readonly service: CommunicationService) {}
   @Get()
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary: 'Read a portal user mailbox for an authorized internal operator'
   })
   async list(
      @Param() target: CommunicationTargetDto,
      @Query() query: CommunicationQueryDto
   ): Promise<PortalEventPage> {
      return this.service.list(await this.service.target(target), query.after);
   }
   @Post('notifications')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary:
         'Publish a durable notification to a verified portal user reference'
   })
   async notify(
      @Param() target: CommunicationTargetDto,
      @Body() dto: CreateNotificationDto
   ): Promise<PortalEvent> {
      return this.service.notify(await this.service.target(target), dto);
   }
   @Post('messages')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary:
         'Publish a reply from an operator, bot adapter or another internal agent'
   })
   async reply(
      @Param() target: CommunicationTargetDto,
      @Body() dto: AgentMessageDto
   ): Promise<PortalEvent> {
      return this.service.send(
         await this.service.target(target),
         dto.conversationId,
         dto,
         'agent'
      );
   }
}
