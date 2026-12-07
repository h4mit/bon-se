import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ControlAuthService } from '../services/control-auth.service';

export const controlAuthGuard: CanActivateFn = async () => {
   const auth = inject(ControlAuthService);
   const router = inject(Router);
   if (!(await auth.ensureSession())) return router.parseUrl('/login');
   return auth.profile()?.mustChangePassword
      ? router.parseUrl('/change-password')
      : true;
};

export const controlSessionGuard: CanActivateFn = async () => {
   const auth = inject(ControlAuthService);
   const router = inject(Router);
   return (await auth.ensureSession()) ? true : router.parseUrl('/login');
};

export const controlSetupPendingGuard: CanActivateFn = async () => {
   const auth = inject(ControlAuthService);
   const router = inject(Router);
   if (auth.profile()?.mustChangePassword && (await auth.ensureSession())) {
      if (auth.profile()?.mustChangePassword) {
         return router.parseUrl('/change-password');
      }
   }
   return (await auth.setupAvailable()) ? router.parseUrl('/setup') : true;
};

export const controlSetupGuard: CanActivateFn = async () => {
   const auth = inject(ControlAuthService);
   const router = inject(Router);
   return (await auth.setupAvailable()) ? true : router.parseUrl('/login');
};
