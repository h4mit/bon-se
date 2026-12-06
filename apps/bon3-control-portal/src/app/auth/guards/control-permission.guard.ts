import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ControlAuthService } from '../services/control-auth.service';
import { ControlPortalSelectionService } from '../../services/control-portal-selection.service';
import { controlLandingRoute } from '../utils/control-auth-navigation';

export function controlPermissionGuard(permission: string): CanActivateFn {
   return () => {
      const auth = inject(ControlAuthService);
      const router = inject(Router);
      const portalSelection = inject(ControlPortalSelectionService);
      return auth.hasPermission(permission)
         ? true
         : router.parseUrl(
              controlLandingRoute(
                 auth.profile(),
                 portalSelection.selectedPortalName()
              )
           );
   };
}
