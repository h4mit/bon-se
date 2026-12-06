import { type HydratedDocument } from 'mongoose';
import type { ChannelEntity } from '../channel.schema';

export type ChannelDocument = HydratedDocument<ChannelEntity>;
