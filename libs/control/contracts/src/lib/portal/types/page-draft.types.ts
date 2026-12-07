export interface PageDraftSnapshot {
   draftRevision: string;
}

export interface SavedPageDraft extends PageDraftSnapshot {
   ok: true;
}

export interface PublishedPageDraft extends SavedPageDraft {
   version: number;
}
