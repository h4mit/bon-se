export interface AdministrativeHistoryFilter {
   action?: string;
   actorId?: string;
   targetType?: string;
   targetId?: string;
   portalName?: string;
   before?: string;
}

export interface AdministrativeHistoryEntry {
   id: string;
   at: string;
   action: string;
   actorId: string;
   targetType: string;
   targetId: string;
   portalName?: string;
   requestId?: string;
   expectedRevision?: number;
   resultingRevision?: number;
}

export interface AdministrativeHistoryPage {
   entries: AdministrativeHistoryEntry[];
   next?: string;
}
