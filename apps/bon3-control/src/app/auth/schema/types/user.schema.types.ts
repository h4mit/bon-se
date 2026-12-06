import { type HydratedDocument } from 'mongoose';
import type { UserEntity } from '../user.schema';

export type UserDocument = HydratedDocument<UserEntity>;
