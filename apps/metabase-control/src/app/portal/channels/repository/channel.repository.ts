import type { ChannelPayload } from '../types/channel.repository.types';
import type {
   ChannelPolicy,
   OmniChannel
} from '@metabase-workspace/control/contracts';

/** Per-channel policy; a channel without a record is enabled for any origin. */
export abstract class ChannelRepository {
   abstract list(): Promise<ChannelPolicy[]>;

   abstract policy(channel: OmniChannel): Promise<ChannelPolicy>;

   abstract upsert(
      channel: OmniChannel,
      payload: ChannelPayload
   ): Promise<void>;
}
