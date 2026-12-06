import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
   ChannelPolicy,
   OmniChannel
} from '@metabase-workspace/control/contracts';
import { ChannelEntity } from '../../schema/index';
import { ChannelRepository } from './channel.repository';
import type { ChannelPayload } from '../types/channel.repository.types';

@Injectable()
export class ChannelRepositoryImpl implements ChannelRepository {
   constructor(
      @InjectModel(ChannelEntity.name)
      private readonly model: Model<ChannelEntity>
   ) {}

   async list(): Promise<ChannelPolicy[]> {
      const channels = await this.model
         .find()
         .sort({ channel: 1 })
         .lean()
         .exec();
      return channels.map(saved => toPolicy(saved.channel, saved));
   }

   async policy(channel: OmniChannel): Promise<ChannelPolicy> {
      return toPolicy(channel, await this.model.findOne({ channel }).lean());
   }

   async upsert(channel: OmniChannel, payload: ChannelPayload): Promise<void> {
      await this.model.updateOne(
         { channel },
         { $set: { channel, ...payload } },
         { upsert: true }
      );
   }
}

/** Only the current policy fields; legacy auth fields are ignored. */
function toPolicy(
   channel: OmniChannel,
   saved: Partial<ChannelEntity> | null
): ChannelPolicy {
   return {
      channel,
      enabled: saved?.enabled ?? true,
      allowedOrigins: saved?.allowedOrigins ?? []
   };
}
