import type { ClientSession } from 'mongoose';

export interface AdministrativeActor {
   type: 'control-user';
   id: string;
}

export interface AdministrativeAuditInput {
   action: string;
   targetType: string;
   targetId: string;
   portalName?: string;
   expectedRevision: number;
   requestId?: string;
}

export interface AdministrativeAuditRecord extends AdministrativeAuditInput {
   actor: AdministrativeActor;
   resultingRevision: number;
}

export interface AdministrativeRevisionWriteContext {
   expectedRevision: number;
   session: ClientSession;
   targetId: string;
}

export interface AdministrativeRevisionWriteResult<T> {
   value: T;
   resultingRevision: number;
}

/**
 * Atomically writes with a database predicate containing the target's complete
 * persistence identity and expected revision, increments that target's revision,
 * and returns null when no record matched both conditions.
 */
export type AdministrativeRevisionWrite<T> = (
   context: AdministrativeRevisionWriteContext
) => Promise<AdministrativeRevisionWriteResult<T> | null>;

export type PageHistoryAction =
   | 'page.create'
   | 'page.update'
   | 'page.publish'
   | 'page.delete'
   | 'page.assign-widget'
   | 'page.set-visibility'
   | 'page.set-active'
   | 'page.update-route';
