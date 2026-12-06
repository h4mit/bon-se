import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import {
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { PersonalityOnboardingStatusService } from '../services/personality-onboarding-status.service';

const PERSONALITY_PORTALS = new Set(['metati']);

export const personalityOnboardingGuard: CanActivateFn = async (
   _route,
   state
) => {
   const portalContext = inject(PortalRouteContextService).context();
   if (!portalContext || !PERSONALITY_PORTALS.has(portalContext.portalName)) {
      return true;
   }

   const onboarding = inject(PersonalityOnboardingStatusService);
   const runtime = inject(RuntimeConfigService);
   const router = inject(Router);
   const onboardingRoute = runtime.portalRoute('personality-question');
   const targetPath = state.url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
   const onboardingPath = onboardingRoute.replace(/\/+$/, '');
   if (
      targetPath === onboardingPath ||
      targetPath.startsWith(`${onboardingPath}/`)
   ) {
      return true;
   }
   const redirect = () => router.parseUrl(onboardingRoute);

   try {
      const status = await onboarding.load(portalContext.portalName);
      return status.completed === true || status.required === false
         ? true
         : redirect();
   } catch {
      return true;
   }
};
