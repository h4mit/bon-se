import type { PortalKycCheck } from '@metabase-workspace/control/contracts';

export interface PortalBranding {
   displayName?: string;
   shortName?: string;
   slogan?: string;
   seoTitle?: string;
   seoDescription?: string;
   keywords?: string[];
   shareImage?: string;
   favicon?: string;
   indexable?: boolean;
   assetKeys?: Record<string, string>;
   logoUrls?: Record<string, string>;
   themeTokens?: Record<string, string>;
   supportedThemes?: string[];
   featureFlags?: Record<string, { enabled: boolean }>;
   defaultTheme?: string;
   themes?: PortalThemeDefinition[];
}

export interface PortalThemeDefinition {
   name: string;
   tokens: Record<string, string>;
}

export interface PortalItem {
   portalName: string;
   displayName: string;
   branding?: PortalBranding;
   portalType: string;
   status: string;
   supportedLanguages: string[];
   channels: string[];
   domains: string[];
   authWidgetId?: string;
   kycEnabled?: boolean;
   kycChecks?: PortalKycCheck[];
   profilePolicy?: {
      endpointPath: string;
      decisionPath: string;
      registeredValues: string[];
      verifiedValues: string[];
   };
   createdAt?: string;
   updatedAt?: string;
}

export type PortalMode = 'list' | 'create' | 'edit';
