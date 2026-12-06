export interface UploadedWidgetArtifact {
   widgetId: string;
   version: string;
   elementTag: string;
   buildUrl: string;
   integrity: string;
   artifactKey: string;
}

export interface WidgetDeletionPayload {
   widgetId: string;
   version: string;
   artifactKeys: string[];
}
