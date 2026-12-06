import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import { isPortalKycCheckEnabled } from '@metabase-workspace/control/contracts';

export const kycGuard: CanActivateFn = async route => {
   const portalAuth = inject(PortalAuthService);
   const runtime = inject(RuntimeConfigService);
   const router = inject(Router);

   const path = route.paramMap.get('pagePath') || route.routeConfig?.path;
   if (path === 'dashboard' || path === 'ekyc') {
      return true;
   }

   // Never trust a stale cached profile for this decision - refresh first so
   // a missing kyc_level reflects the backend's current answer, not a value
   // that just hasn't been fetched yet on this navigation.
   await portalAuth.refreshSession(router.currentNavigation()?.id);
   const profile = portalAuth.profile();
   // A freshly loaded profile that's still missing kyc_level means the
   // backend session is genuinely incomplete, not just "unverified" - menu
   // pages can't render safely. This applies regardless of the KYC feature
   // flag below.
   if (
      profile &&
      (profile.kyc_level === null || profile.kyc_level === undefined)
   ) {
      portalAuth.markSessionUnavailable();
      return router.parseUrl(runtime.portalRoute('session-unavailable'));
   }

   if (!isPortalKycCheckEnabled(runtime.config(), 'route')) {
      return true;
   }

   if (!profile || profile.kyc_level !== 'verified') {
      // Same dedicated status page that direct page access uses, so menu
      // routes explain the missing access instead of bouncing to the dashboard.
      return router.parseUrl(runtime.portalRoute('kyc-required'));
   }
   return true;
};
