import {
   Body,
   Controller,
   Get,
   Header,
   Headers,
   Param,
   Patch,
   Post,
   Query,
   Req,
   Res,
   BadRequestException
} from '@nestjs/common';
import {
   ApiCookieAuth,
   ApiOperation,
   ApiProduces,
   ApiTags
} from '@nestjs/swagger';
import type { Response } from 'express';
import {
   CommunicationQueryDto,
   ConversationIdDto,
   NotificationIdDto,
   SendMessageDto
} from '../dto/communications.dto';
import type { CommunicationRequest } from '../types/communications.types';
import { CommunicationService } from '../service/communication.service';
import { CommunicationStream } from '../service/communication-stream.service';
import type {
   PortalEvent,
   PortalEventPage
} from '@metabase-workspace/control/contracts';

@ApiTags('Portal / Communications')
@ApiCookieAuth('mb_session')
@Controller('portal/:portalName/:lang/communications')
export class CommunicationController {
   constructor(
      private readonly service: CommunicationService,
      private readonly stream: CommunicationStream
   ) {}
   @Get('stream')
   @ApiProduces('text/event-stream')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary:
         'Resume the authenticated portal mailbox; Last-Event-ID overrides after'
   })
   async events(
      @Req() request: CommunicationRequest,
      @Res() response: Response,
      @Query() query: CommunicationQueryDto,
      @Headers('last-event-id') lastId?: string
   ): Promise<void> {
      const owner = await this.service.owner(request);
      const after = lastId === undefined ? query.after : Number(lastId);
      if (
         (lastId !== undefined && !/^\d{1,16}$/.test(lastId)) ||
         !Number.isSafeInteger(after) ||
         after < 0
      )
         throw new BadRequestException('invalid_event_cursor');
      await this.service.allowConnection(owner);
      await this.stream.serve(request, response, owner, after);
   }
   @Get('notifications')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary: 'Read durable notifications after an owner-scoped cursor'
   })
   async notifications(
      @Req() request: CommunicationRequest,
      @Query() query: CommunicationQueryDto
   ): Promise<PortalEventPage> {
      return this.service.list(
         await this.service.owner(request),
         query.after,
         true
      );
   }
   @Patch('notifications/:id/read')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary: 'Mark an owned notification as read, idempotently'
   })
   async read(
      @Req() request: CommunicationRequest,
      @Param() params: NotificationIdDto
   ): Promise<PortalEvent> {
      return this.service.read(await this.service.owner(request), params.id);
   }
   @Get('conversations/:conversationId/messages')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary: 'Read messages in one conversation of the authenticated mailbox'
   })
   async messages(
      @Req() request: CommunicationRequest,
      @Param() params: ConversationIdDto,
      @Query() query: CommunicationQueryDto
   ): Promise<PortalEventPage> {
      return this.service.messages(
         await this.service.owner(request),
         params.conversationId,
         query.after
      );
   }
   @Post('conversations/:conversationId/messages')
   @Header('Cache-Control', 'no-store')
   @ApiOperation({
      summary:
         'Persist a user message and its outbox event atomically; retry with the same idempotencyKey'
   })
   async send(
      @Req() request: CommunicationRequest,
      @Param() params: ConversationIdDto,
      @Body() dto: SendMessageDto
   ): Promise<PortalEvent> {
      return this.service.send(
         await this.service.owner(request),
         params.conversationId,
         dto,
         'user'
      );
   }
}
