import type {
   CurrencyBase,
   FontScale,
   FontFamily,
   ThemeName
} from '../../settings/types/settings.types';
import type { SupportedLocale } from '../../i18n/types/i18n-hub.types';
import type {
   PortalDomainContext,
   PortalKycCheck
} from '@metabase-workspace/control/contracts';

export type RuntimeChannel =
   'web' | 'pwa' | 'android' | 'ios' | 'kiosk' | 'agent' | 'widget';

export interface CapacitorRuntime {
   isNativePlatform?(): boolean;
   getPlatform?(): string;
}

export interface RuntimeFeatureConfig {
   enabled: boolean;
}

export interface RuntimeBaseSettings {
   currencyBase: CurrencyBase;
   fontScale: FontScale;
   fontFamily: FontFamily;
}

export interface RuntimeBrandingConfig {
   displayName?: string;
   shortName?: string;
   slogan?: string;
   seoTitle?: string;
   seoDescription?: string;
   keywords?: string[];
   shareImage?: string;
   favicon?: string;
   indexable?: boolean;
   supportedThemes?: string[];
   defaultTheme?: string;
   themes?: RuntimeThemeConfig[];
   logoUrls?: Record<string, string>;
   themeTokens?: Record<string, string>;
   featureFlags?: Record<string, RuntimeFeatureConfig>;
}

export interface RuntimeThemeConfig {
   name: string;
   tokens: Record<string, string>;
}

export interface RuntimeConfig {
   tenantId: string;
   locale: SupportedLocale;
   theme: ThemeName;
   settings: RuntimeBaseSettings;
   features: Record<string, RuntimeFeatureConfig>;
   loadPortalConfig?: boolean;
   branding?: RuntimeBrandingConfig;
   supportedLanguages?: string[];
   channels?: string[];
   domains?: string[];
   kycEnabled?: boolean;
   kycChecks?: PortalKycCheck[];
}

export interface RuntimeConfigEnvelope {
   success: boolean;
   data?: RuntimeConfig;
}

export interface PortalDomainContextEnvelope {
   success: boolean;
   data?: PortalDomainContext;
}
