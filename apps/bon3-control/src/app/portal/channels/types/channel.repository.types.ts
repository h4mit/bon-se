import type { ChannelPolicy } from '@bon3/control-contracts';

export type ChannelPayload = Omit<ChannelPolicy, 'channel'>;
