import {
   BadRequestException,
   Body,
   Controller,
   Get,
   Param,
   Put
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { ChannelRepository } from '../repository/channel.repository';
import type { ChannelPayload } from '../types/channel.repository.types';
import type { OmniChannel } from '@metabase-workspace/control/contracts';
import { isOmniChannel } from '@metabase-workspace/control/validators';
import { ChannelPolicyDto } from '../dto/channel.dto';

@ApiTags('Admin / Channels')
@ApiCookieAuth('mb_access')
@Controller('admin/channel')
export class ChannelAdminController {
   constructor(private readonly channels: ChannelRepository) {}

   @Permissions('admin.manage')
   @Get()
   list(): unknown {
      return this.channels.list();
   }

   @Permissions('admin.manage')
   @Put(':channel')
   async upsert(
      @Param('channel') channel: OmniChannel,
      @Body() dto: ChannelPolicyDto
   ): Promise<{ ok: boolean }> {
      if (!isOmniChannel(channel))
         throw new BadRequestException('invalid_channel');
      await this.channels.upsert(channel, this.payload(dto));
      return { ok: true };
   }

   private payload(dto: ChannelPolicyDto): ChannelPayload {
      return {
         enabled: dto.enabled,
         allowedOrigins: dto.allowedOrigins ?? []
      };
   }
}
