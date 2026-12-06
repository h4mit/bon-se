import type { Types } from 'mongoose';

export interface PortalLoginContext {
   userAgent?: string;
   ipAddress?: string;
   sessionId?: string;
   portalName?: string;
}

/** The user and portal a session belongs to. */
export interface PortalSessionOwner {
   userId: Types.ObjectId;
   portalName: string;
}
