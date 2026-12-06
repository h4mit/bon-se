export interface WidgetReleaseMetadata {
   widgetId: string;
   schemaVersion?: number;
   version: string;
   kind?: 'content' | 'authentication';
   elementTag: string;
   displayName?: string;
   globalName?: string;
   entry?: string;
   integrity?: string;
   buildUrlFa?: string;
   integrityFa?: string;
   artifactKeyFa?: string;
   assets?: string[];
   serviceKeys?: string[];
   config?: Record<string, unknown>;
   serviceRoutes?: Record<string, string>;
}
