import {
   type AfterViewInit,
   ChangeDetectionStrategy,
   Component,
   computed,
   DestroyRef,
   ElementRef,
   effect,
   inject,
   input,
   signal,
   untracked
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
   NavigationCancel,
   NavigationEnd,
   NavigationError,
   NavigationSkipped,
   Router,
   RouterOutlet,
   UrlTree
} from '@angular/router';
import { filter } from 'rxjs';
import { TeyfAlert } from '@teyf/angular/alert';
import type { WidgetContext, WidgetHostApi } from './widget-contract';
import { WidgetThemeService } from './widget-theme.service';
import { WidgetErrorFeedbackService } from './widget-error-feedback.service';

@Component({
   standalone: true,
   changeDetection: ChangeDetectionStrategy.OnPush,
   imports: [RouterOutlet, TeyfAlert],
   selector: 'mbw-widget-root',
   template: `
      @if (feedback.message(); as text) {
         <div class="alert-layer">
            <teyf-alert
               role="alert"
               aria-live="assertive"
               [open]="true"
               [message]="text"
               variant="error"
               placement="top-center"
               [closable]="true"
               [duration]="6000"
               (teyf-close)="feedback.hide()"
            />
         </div>
      }
      <router-outlet />
   `,
   styles: `
      /*
       * TeyfAlert's :host is display: contents and its visible box is
       * position: fixed, so it resolves against the viewport and ignores any
       * padding on this widget. The transform below turns this zero-height
       * wrapper into the containing block, which is what lets margin-inline
       * pull the toast in from the screen edges.
       */
      .alert-layer {
         position: relative;
         z-index: 10;
         width: auto;
         margin-inline: max(1rem, calc((100% - 26rem) / 2));
         transform: translateZ(0);
      }
   `
})
export class WidgetComponent implements AfterViewInit {
   readonly widgetConfig = input<Record<string, unknown> | null>(null);
   readonly widgetContext = input<WidgetContext | null>(null);
   readonly widgetHost = input<WidgetHostApi | null>(null);

   protected readonly feedback = inject(WidgetErrorFeedbackService);
   private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
   private readonly router = inject(Router);
   private readonly destroyRef = inject(DestroyRef);
   private readonly theme = inject(WidgetThemeService);
   private readonly viewReady = signal(false);
   /**
    * Only a changed host route restarts navigation: the host replaces
    * `widgetConfig` and `widgetContext` (theme, permissions) without moving
    * the user, and re-navigating then would cancel the page's requests.
    */
   private readonly initialRoute = computed(() => {
      const route = this.widgetConfig()?.initialRoute;
      return typeof route === 'string' && route.startsWith('/') ? route : '/';
   });
   private hostNavigationInProgress = false;
   private readyForUserNavigation = false;
   /** Whether the post-view-init navigation has been forced at least once. */
   private initialNavigationForced = false;

   constructor() {
      effect(() => {
         const context = this.widgetContext();
         untracked(() => {
            this.applyHostContext(context);
         });
      });
      effect(() => {
         const viewReady = this.viewReady();
         const route = this.initialRoute();
         untracked(() => {
            if (viewReady) this.syncHostRoute(route);
         });
      });
      effect(() => {
         this.theme.connect(this.widgetContext(), this.widgetHost());
      });
      this.router.events
         .pipe(
            filter(isWidgetRouterTerminalEvent),
            takeUntilDestroyed(this.destroyRef)
         )
         .subscribe(event => {
            this.handleNavigationTerminalEvent(event);
         });
   }

   ngAfterViewInit(): void {
      // Angular Elements timing fix: the router may complete its initial navigation
      // before RouterOutlet is connected to the DOM. Re-navigating ensures the
      // outlet activates the correct route component.
      this.viewReady.set(true);
   }

   private syncHostRoute(route: string): void {
      // Always force a navigation the first time the view is ready so that
      // router-outlet activates even when router.url already equals route.
      // This happens in production: the router performs its initial navigation
      // before RouterOutlet is attached to the DOM, leaving the outlet empty.
      if (!this.initialNavigationForced) {
         this.initialNavigationForced = true;
         this.hostNavigationInProgress = true;
         void this.router.navigateByUrl(route);
         return;
      }
      if (this.isCurrentRoute(route)) {
         this.readyForUserNavigation = true;
         return;
      }
      this.hostNavigationInProgress = true;
      void this.router.navigateByUrl(route);
   }

   /**
    * The host mirrors only the path of `widget-route-change` into its URL and
    * hands it back decoded, so `/list?tab=1` returns as `/list` and
    * `/a%20b` as `/a b`. Compare normalized paths; a query or fragment counts
    * only when the host route sets one.
    */
   private isCurrentRoute(route: string): boolean {
      const target = this.router.parseUrl(route);
      const current = this.router.parseUrl(this.router.url);
      const pathOf = (tree: UrlTree) =>
         this.router.serializeUrl(new UrlTree(tree.root));
      if (pathOf(target) !== pathOf(current)) return false;
      const setsQueryOrFragment =
         Object.keys(target.queryParams).length > 0 || target.fragment !== null;
      return (
         !setsQueryOrFragment ||
         this.router.serializeUrl(target) === this.router.serializeUrl(current)
      );
   }

   private handleNavigationTerminalEvent(
      event: WidgetRouterTerminalEvent
   ): void {
      if (!this.viewReady()) return;
      if (this.hostNavigationInProgress) {
         this.hostNavigationInProgress = false;
         this.readyForUserNavigation = true;
         return;
      }
      if (!(event instanceof NavigationEnd)) return;
      if (!this.readyForUserNavigation) return;
      this.emitRouteChange(event.urlAfterRedirects);
   }

   private applyHostContext(context: WidgetContext | null): void {
      const locale = context?.locale ?? window.MetaBaseWidgets?.locale ?? 'fa';
      const dir = context?.dir ?? (locale === 'fa' ? 'rtl' : 'ltr');
      this.host.nativeElement.setAttribute('lang', locale);
      this.host.nativeElement.setAttribute('dir', dir);
   }

   private emitRouteChange(route: string): void {
      this.host.nativeElement.dispatchEvent(
         new CustomEvent('widget-route-change', {
            detail: { route },
            bubbles: true,
            composed: true
         })
      );
   }
}

type WidgetRouterTerminalEvent =
   NavigationEnd | NavigationCancel | NavigationError | NavigationSkipped;

export function isWidgetRouterTerminalEvent(
   event: unknown
): event is WidgetRouterTerminalEvent {
   return (
      event instanceof NavigationEnd ||
      event instanceof NavigationCancel ||
      event instanceof NavigationError ||
      event instanceof NavigationSkipped
   );
}
