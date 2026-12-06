import type {
   KycLevel,
   PortalLayoutSchema,
   PortalPageAccessError,
   PortalIconType
} from '@metabase-workspace/control/contracts';

export interface PortalMenuItem {
   key: string;
   category: string;
   route: string;
   widgetId: string;
   icon: string;
   iconType: PortalIconType;
   methods: string[];
   queryParams: string[];
   widgetVersion: string;
   rolloutMode: string;
   widgetBuildUrl: string;
   rolloutChannel: string;
   widgetElementTag: string;
   label: string;
   order: number;
}

export interface RenderedPortalLayout {
   pageName: string;
   schema: PortalLayoutSchema;
   version: number;
   status: 'draft' | 'published' | 'inactive';
   kyc: {
      enabled: boolean;
      verified: boolean;
      level: KycLevel | null;
   };
}

export interface RenderedPortalLayoutResolution {
   page: RenderedPortalLayout | null;
   accessError?: PortalPageAccessError;
}

export interface PortalWidgetProxyAccess {
   assigned: boolean;
   allowed: boolean;
   anonymousAllowed: boolean;
   kycDenied: boolean;
}
