import { type ControlUserEntity } from '../../schema/index';

export type ControlUserSource = ControlUserEntity & {
   _id: unknown;
   createdAt?: Date;
   updatedAt?: Date;
};
