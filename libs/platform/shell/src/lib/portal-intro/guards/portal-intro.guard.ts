import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { PortalAuthPresentationService } from '../../portal-auth/services/portal-auth-presentation.service';
import { PortalAuthService } from '../../portal-auth/services/portal-auth.service';
import { PortalIntroStateService } from '../services/portal-intro-state.service';
import { portalRouteParameters } from '../../utils/portal-route-parameters';

export const portalIntroGuard: CanActivateFn = async route => {
   const state = inject(PortalIntroStateService);
   const router = inject(Router);
   const presentations = inject(PortalAuthPresentationService);
   const routeParameters = portalRouteParameters(route);
   const portalName = routeParameters.portalName;
   const lang = routeParameters.lang || 'fa';
   await presentations.load(portalName, lang);
   if (
      !portalName ||
      !presentations.presentation().introEnabled ||
      state.hasSeen(portalName)
   )
      return true;
   return router.createUrlTree(['/', portalName, lang, 'intro']);
};

export const portalAuthFeatureGuard: CanActivateFn = async route => {
   const presentations = inject(PortalAuthPresentationService);
   const auth = inject(PortalAuthService);
   const router = inject(Router);
   const routeParameters = portalRouteParameters(route);
   const portalName = routeParameters.portalName;
   const lang = routeParameters.lang || 'fa';

   // Every auth entry route (intro, login, register, OTP, password reset -
   // whatever carries `authFeature`) is for signed-out viewers only, however
   // it is reached: typed URL, another tab's sign-in, Back or a widget link.
   // The session is confirmed with the BFF rather than the cached profile, so
   // an expired session that was sent to login stays there (no redirect loop).
   if (
      portalName &&
      (await auth.hasVerifiedSession(router.getCurrentNavigation()?.id))
   ) {
      return new RedirectCommand(
         router.createUrlTree(['/', portalName, lang, 'dashboard']),
         { replaceUrl: true }
      );
   }

   await presentations.load(portalName, lang);
   const config = presentations.presentation();
   const feature = route.data['authFeature'] as
      | 'introEnabled'
      | 'loginEnabled'
      | 'registrationEnabled'
      | 'otpEnabled'
      | 'passwordResetEnabled';
   if (config[feature]) return true;
   return router.createUrlTree([
      '/',
      portalName,
      lang,
      config.authenticationRequired ? 'login' : 'dashboard'
   ]);
};
