import {
   EnvironmentInjector,
   inject,
   runInInjectionContext
} from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { firstValueFrom, isObservable } from 'rxjs';

export const lazyPortalIntroGuard: CanActivateFn = (route, state) => {
   const environmentInjector = inject(EnvironmentInjector);
   return import('@bon3/shell').then(async module => {
      const result = runInInjectionContext(environmentInjector, () =>
         module.portalIntroGuard(route, state)
      );
      return isObservable(result) ? firstValueFrom(result) : await result;
   });
};
