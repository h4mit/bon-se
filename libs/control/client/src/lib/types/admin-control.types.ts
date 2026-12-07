export interface WidgetVersionItem {
   widgetId: string;
   version: string;
}
export interface WidgetBindingItem {
   portalName: string;
   widgetId: string;
   serviceId: string;
   methods: string[];
   queryParams: string[];
   intentActions: string[];
}
export interface AdminVersionItem {
   name: string;
   version: string;
}
export interface AdminErrorItem {
   code: string;
   message: string;
   at: string;
}
export interface AdminCacheItem {
   key: string;
   at?: string;
   value?: Record<string, unknown>;
}
export interface AdminAnalyticsItem {
   portal: string;
   page: string;
   action: string;
   at: string;
}
export interface ServiceItemDto {
   key: string;
   route: string;
   serviceKey?: string;
   widgetId: string;
   icon: string;
   labelFa: string;
   labelEn: string;
   rolloutMode: 'stable' | 'blue-green' | 'canary';
   widgetVersion: string;
   widgetBuildUrl: string;
   widgetElementTag: string;
   methods: string[];
   queryParams: string[];
   visibleRoles: string[];
   visibleUsers: string[];
   requiredPermissions: string[];
   channels: string[];
   isActive: boolean;
   isDisabled?: boolean;
   isComingSoon?: boolean;
   order: number;
}
export interface ServiceCategoryDto {
   portalName: string;
   key: string;
   icon: string;
   labelFa: string;
   labelEn: string;
   isActive: boolean;
   order: number;
   services: ServiceItemDto[];
}
export interface WidgetReleaseItem {
   widgetId: string;
   version: string;
   kind?: 'content' | 'authentication';
   displayName?: string;
   logoUrl?: string;
   elementTag: string;
   buildUrl: string;
   integrity: string;
   artifactKey?: string;
   buildUrlFa?: string;
   integrityFa?: string;
   artifactKeyFa?: string;
   metadataUrl?: string;
   metadataIntegrity?: string;
   metadataArtifactKey?: string;
   channel: 'stable' | 'blue' | 'green' | 'canary';
   status: 'active' | 'paused' | 'archived';
   rolloutPercent: number;
   serviceKeys?: string[];
   config?: Record<string, unknown>;
   serviceRoutes?: Record<string, string>;
}
export interface AdminPortalItem {
   portalName: string;
   displayName: string;
   status: string;
   defaultLang?: string;
   supportedLanguages?: string[];
   portalType?: string;
   /** Public hostnames of the portal, without scheme. */
   domains?: string[];
   branding?: {
      displayName?: string;
      shortName?: string;
      slogan?: string;
      assetKeys?: Record<string, string>;
      logoUrls?: Record<string, string>;
      themeTokens?: Record<string, string>;
      defaultTheme?: string;
      themes?: {
         name: string;
         tokens: Record<string, string>;
      }[];
   };
}
export type ControlUserRole = 'super-admin' | 'admin' | 'editor' | 'viewer';
export type AssignableControlUserRole = Exclude<ControlUserRole, 'super-admin'>;
export interface ControlUserItem {
   id: string;
   phone: string;
   role: ControlUserRole;
   active: boolean;
   mustChangePassword: boolean;
   lastLoginAt?: string;
   createdAt?: string;
   updatedAt?: string;
}
