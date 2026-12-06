import {
   EnvironmentInjector,
   inject,
   runInInjectionContext
} from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { firstValueFrom, isObservable } from 'rxjs';

export const lazyPortalAuthFeatureGuard: CanActivateFn = (route, state) => {
   const environmentInjector = inject(EnvironmentInjector);
   return import('@metabase-workspace/shell').then(async module => {
      const result = runInInjectionContext(environmentInjector, () =>
         module.portalAuthFeatureGuard(route, state)
      );
      return isObservable(result) ? firstValueFrom(result) : await result;
   });
};
