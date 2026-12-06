import { effect, inject, Injectable, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { filter } from 'rxjs';
import { nameCurrentPage, setTelemetryLabels } from '../../observability';

/** Tells telemetry which portal and page the viewer is on. */
@Injectable({ providedIn: 'root' })
export class PortalTelemetryContext {
   private readonly injector = inject(Injector);
   private readonly router = inject(Router);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly navigations = this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      takeUntilDestroyed()
   );

   /** Waits for the configuration: `config()` throws until it has loaded. */
   async start(): Promise<void> {
      await this.runtime.initializeRouteContext();
      effect(
         () => {
            const { tenantId, locale } = this.runtime.config();
            setTelemetryLabels({
               portal: tenantId,
               lang: locale,
               channel: this.runtime.channel()
            });
         },
         { injector: this.injector }
      );
      this.navigations.subscribe(event => {
         const { tenantId, locale } = this.runtime.config();
         const page = telemetryPageName(
            event.urlAfterRedirects,
            tenantId,
            locale
         );
         setTelemetryLabels({ page });
         nameCurrentPage(page);
      });
   }
}

/** `/metabank/fa/cards/123?a=1` -> `/cards/*`: ids must not become page names. */
export function telemetryPageName(
   url: string,
   portal: string,
   locale: string
): string {
   const path = url.split(/[?#]/)[0] ?? '';
   const segments = path.split('/').filter(Boolean);
   const start =
      (segments[0] === portal ? 1 : 0) +
      (segments[segments[0] === portal ? 1 : 0] === locale ? 1 : 0);
   const [page, ...rest] = segments.slice(start);
   if (!page) return '/';
   return rest.length ? `/${page}/*` : `/${page}`;
}
