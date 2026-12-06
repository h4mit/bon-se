import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongoSchema } from 'mongoose';
import type {
   PortalCommunicationPayload,
   PortalEventType
} from '@metabase-workspace/control/contracts';
@Schema({ collection: 'portal_communications' })
export class CommunicationEntity {
   @Prop({ required: true }) userId!: string;
   @Prop({ required: true }) portalName!: string;
   @Prop({ required: true }) cursor!: number;
   @Prop({ required: true }) type!: PortalEventType;
   @Prop({ required: true, type: MongoSchema.Types.Mixed })
   data!: PortalCommunicationPayload;
   @Prop({ required: true }) occurredAt!: string;
   @Prop({ required: true }) idempotencyKey!: string;
   @Prop({ required: true, default: false }) published!: boolean;
   @Prop() readAt?: string;
}
export const CommunicationSchema =
   SchemaFactory.createForClass(CommunicationEntity);
CommunicationSchema.index(
   { portalName: 1, userId: 1, cursor: 1 },
   { unique: true, name: 'communication_owner_cursor' }
);
CommunicationSchema.index(
   { portalName: 1, userId: 1, idempotencyKey: 1 },
   { unique: true, name: 'communication_idempotency' }
);
CommunicationSchema.index(
   { published: 1, _id: 1 },
   { name: 'communication_outbox' }
);
CommunicationSchema.index(
   { portalName: 1, userId: 1, type: 1, cursor: 1 },
   { name: 'communication_history' }
);
@Schema({ collection: 'portal_communication_counters' })
export class CommunicationCounterEntity {
   @Prop({ required: true }) userId!: string;
   @Prop({ required: true }) portalName!: string;
   @Prop({ required: true, default: 0 }) cursor!: number;
}
export const CommunicationCounterSchema = SchemaFactory.createForClass(
   CommunicationCounterEntity
);
CommunicationCounterSchema.index(
   { portalName: 1, userId: 1 },
   { unique: true, name: 'communication_counter_owner' }
);
