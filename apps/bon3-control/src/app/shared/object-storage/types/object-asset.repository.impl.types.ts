import { type ObjectAssetEntity } from '../schema/object-asset.schema';

export type ObjectAssetSource = ObjectAssetEntity & {
   upstreamCreatedAt?: Date;
   upstreamUpdatedAt?: Date;
};
