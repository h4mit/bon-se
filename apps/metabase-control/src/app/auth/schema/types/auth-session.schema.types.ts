import { type HydratedDocument } from 'mongoose';
import type { AuthSessionEntity } from '../auth-session.schema';

export type AuthSessionDocument = HydratedDocument<AuthSessionEntity>;
