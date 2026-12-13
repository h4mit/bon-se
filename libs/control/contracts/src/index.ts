// --- AUTH ---
export * from './lib/auth/types/auth.types';
// --- PORTAL ---
export * from './lib/portal/types/portal-layout.types';
export * from './lib/portal/types/page-draft.types';
export type { PortalIconType } from './lib/portal/types/portal-icon.types';
export * from './lib/portal/omni-channel.types';
export type {
   OmniChannel,
   ChannelPolicy
} from './lib/portal/types/omni-channel.types';
export * from './lib/portal/portal-catalog.types';
export type {
   PortalType,
   PortalStatus,
   PortalKycCheck,
   PortalKycConfiguration,
   PortalThemeDefinition,
   PortalProfilePolicy,
   PortalBranding,
   PortalCatalog,
   PortalDomainContext,
   PortalRouteContext,
   PortalAuthConfig,
   PortalAuthWidgetRelease
} from './lib/portal/types/portal-catalog.types';
export * from './lib/portal/types/service-menu.types';
export * from './lib/portal/portal-language.types';
export type {
   PortalLanguageCode,
   PortalLanguageOption
} from './lib/portal/types/portal-language.types';
export * from './lib/portal/portal-theme.types';
export type {
   PortalTheme,
   PortalThemeOption,
   PortalUserThemePreference
} from './lib/portal/types/portal-theme.types';

// --- SERVICES ---
export * from './lib/services/service.types';
export { default as REGISTRY_DEMO_SERVICES } from './lib/registry-demo-services.json';
export type {
   ServiceMethod,
   ServiceWritableStatus,
   AdminService,
   AdminServicePreview,
   AdminServiceInput,
   AdminServiceUpdate
} from './lib/types/service.types';

// --- WIDGETS ---
export * from './lib/widgets/constants/widget-runtime';
export * from './lib/widgets/types/widget.types';

// --- SHARED ---
export * from './lib/shared/types/api-response.types';
export * from './lib/shared/types/control.types';

export * from './lib/communications/types/communications.types';
export type {
   AdministrativeHistoryFilter,
   AdministrativeHistoryPage,
   AdministrativeHistoryEntry
} from './lib/shared/types/administrative-history.types';
