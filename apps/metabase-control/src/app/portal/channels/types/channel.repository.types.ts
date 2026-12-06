import type { ChannelPolicy } from '@metabase-workspace/control/contracts';

export type ChannelPayload = Omit<ChannelPolicy, 'channel'>;
