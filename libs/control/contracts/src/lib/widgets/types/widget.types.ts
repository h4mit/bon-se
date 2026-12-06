export type ServiceContractStatus = 'active' | 'paused' | 'archived';
export type WidgetReleaseStatus = 'active' | 'paused' | 'archived';
export type WidgetReleaseChannel = 'stable' | 'blue' | 'green' | 'canary';
export type WidgetKind = 'content' | 'authentication';

export interface ServiceContract {
   serviceKey: string;
   microserviceKey: string;
   methods: string[];
   labelFa: string;
   labelEn: string;
   descriptionFa: string;
   descriptionEn: string;
   ownerWidgetIds: string[];
   status: ServiceContractStatus;
   /**
    * A successful change through this service (e.g. completing KYC) may
    * change the user's authorization; the BFF then reissues the access token.
    */
   refreshesSession?: boolean;
}

export interface WidgetRelease {
   widgetId: string;
   version: string;
   kind?: WidgetKind;
   displayName: string;
   logoUrl: string;
   elementTag: string;
   buildUrl: string;
   integrity: string;
   artifactKey: string;
   buildUrlFa?: string;
   integrityFa?: string;
   artifactKeyFa?: string;
   metadataUrl?: string;
   metadataIntegrity?: string;
   metadataArtifactKey?: string;
   channel: WidgetReleaseChannel;
   status: WidgetReleaseStatus;
   rolloutPercent: number;
   serviceKeys: string[];
   config: Record<string, unknown>;
   serviceRoutes: Record<string, string>;
}
