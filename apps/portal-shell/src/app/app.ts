import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { PortalRouteContextService, ToastService } from '@bon3/core';
import { GlobalProgressBar } from '@bon3/ui/lib/loading/global-progress-bar';
import { ToastComponent } from '@bon3/ui/lib/toast/toast.component';
import {
   isPortalViewportAllowed,
   portalViewportDeniedError,
   PORTAL_VIEWPORT_DENIED_CODE
} from './utils/portal-viewport.policy';

@Component({
   imports: [RouterModule, GlobalProgressBar, ToastComponent],
   selector: 'mb-app-root',
   templateUrl: './app.html',
   styleUrl: './app.scss',
   changeDetection: ChangeDetectionStrategy.OnPush,
   host: {
      '(window:resize)': 'onWindowResize()'
   }
})
export class App {
   protected readonly toasts = inject(ToastService).toasts;
   private readonly router = inject(Router);
   private readonly routeContext = inject(PortalRouteContextService);

   onWindowResize(): void {
      const context = this.routeContext.context();
      if (context && typeof globalThis.innerWidth === 'number') {
         if (!isPortalViewportAllowed(context.channel, globalThis.innerWidth)) {
            if (
               this.routeContext.accessError()?.code !==
               PORTAL_VIEWPORT_DENIED_CODE
            ) {
               const returnUrl = this.router.url;
               this.routeContext.setLocalAccessDenied(
                  portalViewportDeniedError()
               );
               void this.router.navigate(['/forbidden'], {
                  queryParams: { returnUrl },
                  replaceUrl: true
               });
            }
         } else {
            if (
               this.routeContext.accessError()?.code ===
               PORTAL_VIEWPORT_DENIED_CODE
            ) {
               const returnUrl = this.safeReturnUrl(
                  this.router.parseUrl(this.router.url).queryParams[
                     'returnUrl'
                  ],
                  context.portalName,
                  context.locale
               );
               this.routeContext.clearLocalAccessDenied();
               void this.router.navigateByUrl(
                  returnUrl ??
                     `/${context.portalName}/${context.locale}/dashboard`,
                  { replaceUrl: true }
               );
            }
         }
      }
   }

   private safeReturnUrl(
      value: unknown,
      portalName: string,
      locale: string
   ): string | null {
      if (typeof value !== 'string') return null;
      const portalRoot = `/${portalName}/${locale}`;
      return value === portalRoot || value.startsWith(`${portalRoot}/`)
         ? value
         : null;
   }
}
