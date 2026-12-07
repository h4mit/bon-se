import { DOCUMENT, Location } from '@angular/common';
import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationError, NavigationStart, Router } from '@angular/router';
import { completedControlForm } from './auth/utils/control-auth-navigation';
import {
   isChunkLoadFailure,
   recoverControlBuild
} from './recover-control-build';

export function watchControlRouteRecovery(): void {
   const router = inject(Router);
   const doc = inject(DOCUMENT);
   const location = inject(Location);
   const destroy = inject(DestroyRef);
   let recoverableNavigation = -1;
   let pending: AbortController | undefined;
   destroy.onDestroy(() => pending?.abort());
   router.events.pipe(takeUntilDestroyed(destroy)).subscribe(event => {
      if (event instanceof NavigationStart) {
         pending?.abort();
         const previous = router.lastSuccessfulNavigation()?.finalUrl;
         const completed =
            router.currentNavigation()?.extras.info ===
            completedControlForm.info;
         const fromDashboard =
            previous?.toString().split(/[?#]/, 1)[0] === '/dashboard';
         recoverableNavigation =
            !previous || completed || fromDashboard ? event.id : -1;
      } else if (
         event instanceof NavigationError &&
         event.id === recoverableNavigation &&
         event.target &&
         isChunkLoadFailure(event.error, doc.baseURI)
      ) {
         const controller = new AbortController();
         pending = controller;
         doc.addEventListener('input', () => controller.abort(), {
            once: true,
            signal: controller.signal
         });
         const timeout = setTimeout(() => controller.abort(), 5000);
         void recoverControlBuild(
            doc,
            location.prepareExternalUrl(event.target.url),
            controller.signal
         ).finally(() => {
            clearTimeout(timeout);
            controller.abort();
         });
      }
   });
}
