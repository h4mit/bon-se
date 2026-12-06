import { type HydratedDocument } from 'mongoose';
import type { OBJECT_ASSET_KINDS } from '../schema/object-asset.schema';
import type { OBJECT_ASSET_STATUSES } from '../schema/object-asset.schema';
import type { ObjectAssetEntity } from '../schema/object-asset.schema';

export type ObjectAssetKind = (typeof OBJECT_ASSET_KINDS)[number];

export type ObjectAssetStatus = (typeof OBJECT_ASSET_STATUSES)[number];

export type ObjectAssetDocument = HydratedDocument<ObjectAssetEntity>;
