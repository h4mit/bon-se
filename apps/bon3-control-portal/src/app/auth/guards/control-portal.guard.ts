import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ControlPortalSelectionService } from '../../services/control-portal-selection.service';
import { ControlAuthService } from '../services/control-auth.service';
import { controlLandingRoute } from '../utils/control-auth-navigation';

export const controlPortalGuard: CanActivateFn = () => {
   const portalSelection = inject(ControlPortalSelectionService);
   const auth = inject(ControlAuthService);
   const router = inject(Router);
   return portalSelection.selectedPortalName()
      ? true
      : router.parseUrl(controlLandingRoute(auth.profile(), ''));
};
