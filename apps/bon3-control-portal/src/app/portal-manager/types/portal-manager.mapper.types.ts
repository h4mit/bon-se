export interface PortalManagerFormValue {
   portalName: string;
   displayName: string;
   shortName: string;
   slogan: string;
   seoTitle: string;
   seoDescription: string;
   keywords: string;
   shareImage: string;
   faviconKey: string;
   indexable: boolean;
   portalType: string;
   status: string;
   supportedLanguages: string[];
   domains: string[];
   channels: string[];
   supportedThemes: string[];
   logoKey: string;
   authWidgetId: string;
   kycRouteCheck: boolean;
   kycLayoutCheck: boolean;
   kycProxyCheck: boolean;
   profileEndpointPath: string;
   profileDecisionPath: string;
   profileRegisteredValues: string;
   profileVerifiedValues: string;
   colors: Record<string, string>;
}
