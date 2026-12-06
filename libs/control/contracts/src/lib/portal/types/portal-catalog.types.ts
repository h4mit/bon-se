import type { PortalLanguageCode } from './portal-language.types';
import type { OmniChannel } from './omni-channel.types';
import type { PORTAL_KYC_CHECKS } from '../portal-catalog.types';

export type PortalType =
   'retail' | 'business' | 'family' | 'private' | 'partner';

export type PortalStatus = 'active' | 'paused' | 'archived';

export type PortalKycCheck = (typeof PORTAL_KYC_CHECKS)[number];

export interface PortalKycConfiguration {
   kycEnabled?: boolean;
   kycChecks?: readonly PortalKycCheck[];
}

export interface PortalThemeDefinition {
   name: string;
   tokens: Record<string, string>;
}

export interface PortalProfilePolicy {
   endpointPath: string;
   decisionPath: string;
   registeredValues: string[];
   verifiedValues: string[];
}

export interface PortalBranding {
   displayName: string;
   shortName: string;
   slogan: string;
   seoTitle?: string;
   seoDescription?: string;
   keywords?: string[];
   shareImage?: string;
   favicon?: string;
   indexable?: boolean;
   defaultTheme: string;
   themes: PortalThemeDefinition[];
   supportedThemes?: string[];
   assetKeys?: Record<string, string>;
   logoUrls: Record<string, string>;
   themeTokens: Record<string, string>;
   featureFlags: Record<string, { enabled: boolean }>;
}

export interface PortalCatalog extends PortalKycConfiguration {
   portalName: string;
   displayName: string;
   portalType: PortalType;
   status: PortalStatus;
   supportedLanguages: string[];
   channels: string[];
   domains: string[];
   authWidgetId?: string;
   profilePolicy?: PortalProfilePolicy;
   branding: PortalBranding;
}

/** Minimal bootstrap context resolved from the public request hostname. */
export interface PortalDomainContext {
   portalName: string;
   locale: PortalLanguageCode;
}

/** Minimal public route contract; it never resolves or exposes a widget release. */
export interface PortalRouteContext {
   /** Public favicon asset reference; no runtime page/widget resolution required. */
   favicon?: string;
   portalName: string;
   locale: string;
   /** Effective channel after portal channel policy has been resolved. */
   channel: OmniChannel;
   authenticationRequired: boolean;
}

/** Public, presentation-only configuration consumed before authentication. */
export interface PortalAuthConfig {
   portalName: string;
   locale: string;
   displayName: string;
   authenticationRequired: boolean;
   introEnabled: boolean;
   loginEnabled: boolean;
   registrationEnabled: boolean;
   otpEnabled: boolean;
   passwordResetEnabled: boolean;
   widget: PortalAuthWidgetRelease | null;
}

export interface PortalAuthWidgetRelease {
   widgetId: string;
   version: string;
   elementTag: string;
   buildUrl: string;
   integrity: string;
   config: Record<string, unknown>;
}
