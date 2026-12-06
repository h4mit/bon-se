import { createWidgetHost } from '../../utils/create-widget-host';
import type {
   AuthWidgetSessionHandler,
   MountedWidgetHost
} from '../../types/layout-slot.types';
import { NgComponentOutlet } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
   afterRenderEffect,
   Component,
   ElementRef,
   computed,
   effect,
   inject,
   input,
   output,
   untracked,
   viewChild,
   ChangeDetectionStrategy
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
   AppSettingsService,
   IntentBus,
   LocalizationService,
   LayoutPlugin,
   bon3ApiUrl,
   RuntimeConfigService
} from '@bon3/core';
import { WidgetRegistryService } from '@bon3/widget-runtime';
import {
   WidgetContext,
   WidgetServiceRequest,
   BON3_WIDGET_RUNTIME
} from '@bon3/widget-contracts';
import { navigateToChangedUrl } from '../../utils/router-navigation';
import { widgetServiceHeaders } from '../../utils/widget-service-headers';
import { WidgetUnavailable } from '../../../widget-unavailable/widget-unavailable';
import { WidgetMountController } from '../../services/widget-mount.controller';

@Component({
   selector: 'lib-layout-slot',
   imports: [NgComponentOutlet, WidgetUnavailable],
   providers: [WidgetMountController],
   templateUrl: './layout-slot.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './layout-slot.scss'
})
export class LayoutSlot {
   protected readonly i18n = inject(LocalizationService);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly appSettings = inject(AppSettingsService);
   private readonly widgetRegistry = inject(WidgetRegistryService);
   private readonly widgetMount = inject(WidgetMountController);
   private readonly intentBus = inject(IntentBus);
   private readonly http = inject(HttpClient);
   private readonly router = inject(Router);
   private readonly route = inject(ActivatedRoute);
   readonly plugin = input<LayoutPlugin | null>(null);
   readonly appearance = input<'card' | 'bare' | 'transparent'>('card');
   readonly widgetId = input<string | null>(null);
   readonly widgetBuildUrl = input<string | null>(null);
   readonly widgetElementTag = input<string | null>(null);
   readonly widgetIntegrity = input<string | null>(null);
   readonly widgetConfig = input<Record<string, unknown> | null>(null);
   readonly authSession = input<AuthWidgetSessionHandler>();
   readonly resolutionPending = input(false);
   /** Single-widget pages: center loading and unavailable states in the viewport. */
   readonly fillViewportState = input(false);
   readonly replaceHostNavigation = input(false);
   readonly widgetRouteChange = output<string>();
   readonly host = viewChild<ElementRef<HTMLElement>>('host');

   private readonly routeSegments = toSignal(this.route.url, {
      initialValue: this.route.snapshot.url
   });
   private readonly widgetRoute = computed(() => {
      const path = this.routeSegments()
         .map(segment => segment.path)
         .filter(Boolean)
         .join('/');
      return path ? `/${path}` : '/';
   });

   readonly resolvedWidgetConfig = computed<Record<string, unknown> | null>(
      () => {
         const config = this.widgetConfig();
         const initialRoute = this.widgetRoute();
         if (!config && initialRoute === '/') return null;
         return { ...config, initialRoute };
      }
   );

   readonly widgetContext = computed<WidgetContext>(() => {
      const config = this.runtime.config();
      const locale = this.appSettings.settings().locale;
      const themeName = this.appSettings.settings().theme;
      const theme = config.branding?.themes?.find(
         item => item.name === themeName
      );
      return {
         locale,
         dir: locale === 'fa' ? 'rtl' : 'ltr',
         portalName: config.tenantId,
         channel: this.runtime.channel(),
         theme: {
            name: themeName,
            tokens: theme?.tokens ?? config.branding?.themeTokens ?? {},
            mode: this.appSettings.settings().themeMode,
            resolvedMode: this.appSettings.resolvedThemeMode()
         },
         permissions: this.runtime.widgetPermissions(),
         extra: {
            settings: config.settings,
            branding: config.branding
         }
      };
   });

   readonly remoteWidgetId = computed(() => {
      const id = this.widgetId();
      if (!id) return null;
      if (this.widgetBuildUrl() && this.widgetElementTag()) return id;
      return this.widgetRegistry.has(id) ? id : null;
   });

   readonly widgetLoading = this.widgetMount.loading;
   readonly widgetUnavailable = this.widgetMount.unavailable;

   constructor() {
      afterRenderEffect(onCleanup => {
         this.widgetElementTag();
         this.widgetBuildUrl();
         this.widgetIntegrity();
         this.authSession();
         const widgetId = this.remoteWidgetId();
         const host = this.host()?.nativeElement;

         untracked(() => this.ensureRemoteRegistration());

         if (!widgetId || !host) {
            untracked(() => this.widgetMount.teardown());
         } else {
            untracked(() => {
               this.widgetMount.teardown();
               let active = true;
               onCleanup(() => {
                  active = false;
                  this.widgetMount.teardown();
               });
               void this.widgetMount.mount({
                  host,
                  widgetId,
                  widgetHost: this.createHost(),
                  context: this.widgetContext(),
                  config: this.resolvedWidgetConfig(),
                  isActive: () => active,
                  onHostEvent: event => {
                     if (event.type === 'navigate' && event.route) {
                        const targetUrl = this.runtime.portalRoute(event.route);
                        navigateToChangedUrl(
                           this.router,
                           this.router.parseUrl(targetUrl),
                           this.replaceHostNavigation()
                              ? { replaceUrl: true }
                              : undefined
                        );
                     }
                  },
                  onRouteChange: route => {
                     this.widgetRouteChange.emit(route);
                     this.navigateToWidgetRoute(route);
                  }
               });
            });
         }
      });

      effect(() => {
         const context = this.widgetContext();
         const config = this.resolvedWidgetConfig();
         untracked(() => this.widgetMount.updateProperties(context, config));
      });
   }

   private ensureRemoteRegistration(): void {
      const widgetId = this.widgetId();
      const elementTag = this.widgetElementTag();
      const scriptUrl = this.widgetBuildUrl();
      if (widgetId && elementTag && scriptUrl) {
         this.widgetRegistry.registerRemote({
            widgetId,
            elementTag,
            scriptUrl,
            integrity: this.widgetIntegrity() ?? undefined,
            runtime: BON3_WIDGET_RUNTIME
         });
      }
   }

   private createHost(): MountedWidgetHost {
      const sourceServiceId = this.widgetId() ?? '';
      return createWidgetHost(
         sourceServiceId,
         this.intentBus,
         request => this.requestService(request, sourceServiceId),
         this.authSession()
      );
   }

   private requestService<TResult>(
      request: WidgetServiceRequest,
      sourceServiceId: string
   ): Promise<TResult> {
      const serviceKey = encodeURIComponent(request.serviceKey);
      const version = encodeURIComponent(request.version);
      const path = (request.path ?? '')
         .split('/')
         .filter(Boolean)
         .map(segment => encodeURIComponent(segment))
         .join('/');
      const url = bon3ApiUrl(
         `${serviceKey}/${version}${path ? `/${path}` : ''}`
      );
      let params = new HttpParams();
      for (const [key, value] of Object.entries(request.query ?? {})) {
         const values = Array.isArray(value) ? value : [value];
         for (const item of values) params = params.append(key, String(item));
      }
      return firstValueFrom(
         this.http.request<TResult>(request.method ?? 'GET', url, {
            body: request.body,
            params,
            headers: widgetServiceHeaders(sourceServiceId, request)
         })
      );
   }

   private navigateToWidgetRoute(route: string): void {
      const widgetId = this.widgetId();
      if (widgetId) {
         const childPath = this.normalizedWidgetRoute(route);
         if (childPath !== null) {
            const parentRoute = this.route.parent;
            if (parentRoute) {
               const commands = childPath
                  ? childPath
                       .split('/')
                       .map(segment => decodeURIComponent(segment))
                  : ['.'];
               const target = this.router.createUrlTree(commands, {
                  relativeTo: parentRoute,
                  queryParamsHandling: 'preserve',
                  preserveFragment: true
               });
               navigateToChangedUrl(this.router, target);
            }
         }
      }
   }

   private normalizedWidgetRoute(route: string): string | null {
      if (!route.startsWith('/') || route.startsWith('//')) return null;
      try {
         return route
            .split(/[?#]/, 1)[0]
            .split('/')
            .filter(Boolean)
            .map(segment => encodeURIComponent(decodeURIComponent(segment)))
            .join('/');
      } catch {
         return null;
      }
   }
}
