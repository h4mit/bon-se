import { inject } from '@angular/core';

import { CanMatchFn, Router } from '@angular/router';
import { RuntimeConfigService } from '../../runtime/services/runtime-config';

export function featureEnabledGuard(featureId: string): CanMatchFn {
   return () => {
      const runtime = inject(RuntimeConfigService);
      const router = inject(Router);

      return runtime.featureEnabled(featureId) || router.parseUrl('/');
   };
}
