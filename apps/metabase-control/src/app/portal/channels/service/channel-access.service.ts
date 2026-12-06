import { ForbiddenException, Injectable } from '@nestjs/common';
import type {
   ChannelPolicy,
   OmniChannel
} from '@metabase-workspace/control/contracts';
import { ChannelRepository } from '../repository/channel.repository';

/** Enforces a channel's enabled flag and its origin allow-list. */
@Injectable()
export class ChannelAccessService {
   constructor(private readonly channels: ChannelRepository) {}

   async assertAccess(
      channel: OmniChannel,
      origin: string | undefined
   ): Promise<ChannelPolicy> {
      const policy = await this.channels.policy(channel);
      if (!policy.enabled) throw new ForbiddenException('channel_disabled');
      if (
         policy.allowedOrigins.length &&
         (!origin || !policy.allowedOrigins.includes(origin))
      ) {
         throw new ForbiddenException('channel_origin_denied');
      }
      return policy;
   }
}
