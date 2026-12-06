import type {
   PortalKycCheck,
   PortalKycConfiguration
} from './types/portal-catalog.types';

export const PORTAL_KYC_CHECKS = ['route', 'layout', 'proxy'] as const;

export function resolvePortalKycChecks(
   configuration: PortalKycConfiguration
): PortalKycCheck[] {
   if (Array.isArray(configuration.kycChecks)) {
      return PORTAL_KYC_CHECKS.filter(check =>
         configuration.kycChecks?.includes(check)
      );
   }
   return configuration.kycEnabled ? [...PORTAL_KYC_CHECKS] : [];
}

export function isPortalKycCheckEnabled(
   configuration: PortalKycConfiguration,
   check: PortalKycCheck
): boolean {
   return resolvePortalKycChecks(configuration).includes(check);
}
