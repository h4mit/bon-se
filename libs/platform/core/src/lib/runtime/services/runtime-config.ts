import { RuntimeConfigApiService } from './runtime-config-api.service';
import { RESOLVE_PORTAL_RUNTIME_CONTEXT } from '../tokens/resolve-portal-runtime-context.token';
import { ANONYMOUS_VIEWER } from '../constants/anonymous-viewer';
import { detectRuntimeChannel } from '../utils/runtime-channel';
import {
   runtimePathContext,
   isLocalDevelopmentHostname
} from '../utils/runtime-path-context';
import type {
   RuntimeChannel,
   RuntimeConfig
} from '../types/runtime-config.types';
import { DOCUMENT } from '@angular/common';

import { computed, inject, Injectable, signal } from '@angular/core';

import { isSupportedLocale } from '../../i18n/utils/i18n-hub';
import type { SupportedLocale } from '../../i18n/types/i18n-hub.types';

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
   private readonly api = inject(RuntimeConfigApiService);
   private readonly document = inject(DOCUMENT);
   private readonly resolvePortalContext = inject(
      RESOLVE_PORTAL_RUNTIME_CONTEXT
   );
   /**
    * Loaded from the deployment's `/config/runtime-config.json` and the portal
    * context; there are no built-in defaults (portal, locale, features).
    */
   private readonly state = signal<RuntimeConfig | null>(null);
   private readonly portalChannel = signal<RuntimeChannel | null>(null);
   private readonly viewerKey = signal(ANONYMOUS_VIEWER);
   private readonly viewerWidgetPermissions = signal<
      Readonly<Record<string, readonly string[]>>
   >({});
   private bootstrapPromise: Promise<void> | null = null;
   private loadPromise: Promise<void> | null = null;

   /** @throws Error while the runtime configuration is not loaded yet. */
   readonly config = computed(() => {
      const config = this.state();
      if (!config) {
         throw new Error('Runtime configuration is not loaded yet');
      }
      return config;
   });

   load(): Promise<void> {
      this.loadPromise ??= this.loadOnce();
      return this.loadPromise;
   }

   initializeRouteContext(): Promise<void> {
      this.bootstrapPromise ??= this.initializeRouteContextOnce();
      return this.bootstrapPromise;
   }

   reload(): Promise<void> {
      this.loadPromise = this.loadOnce();
      return this.loadPromise;
   }

   setRouteContext(tenantId: string, locale: SupportedLocale): void {
      this.state.set({ ...this.config(), tenantId, locale });
      this.portalChannel.set(null);
   }

   setPortalChannel(channel: RuntimeChannel): void {
      this.portalChannel.set(channel);
   }

   /** Identity key of the current portal user; see ControlClientRuntime.viewer. */
   viewer(): string {
      return this.viewerKey();
   }

   setViewer(key: string): void {
      this.viewerKey.set(key);
   }

   /**
    * The signed-in viewer's Keycloak widget permissions (`resource -> scopes`)
    * forwarded to widgets; empty when signed out.
    */
   readonly widgetPermissions = this.viewerWidgetPermissions.asReadonly();

   setWidgetPermissions(
      permissions: Readonly<Record<string, readonly string[]>>
   ): void {
      this.viewerWidgetPermissions.set(permissions);
   }

   private async loadOnce(): Promise<void> {
      await this.initializeRouteContext();

      const config = this.config();
      const context = runtimePathContext(this.document.location.pathname) ?? {
         tenantId: config.tenantId,
         locale: config.locale
      };
      const portalConfig = this.resolvePortalContext
         ? await this.api.loadPortalConfig(config, context)
         : {};
      const locale = context.locale;

      if (
         portalConfig.locale &&
         isSupportedLocale(portalConfig.locale) &&
         portalConfig.locale !== locale
      ) {
         const pathParts = this.document.location.pathname.split('/');
         if (pathParts[1] === context.tenantId && pathParts[2] === locale) {
            pathParts[2] = portalConfig.locale;
            this.document.location.replace(
               pathParts.join('/') +
                  this.document.location.search +
                  this.document.location.hash
            );
            await new Promise(() => {});
         }
      }

      this.state.set({
         ...config,
         ...context,
         ...portalConfig,
         locale: isSupportedLocale(portalConfig.locale ?? locale)
            ? (portalConfig.locale ?? locale)
            : config.locale,
         settings: {
            ...config.settings,
            ...portalConfig.settings
         },
         features: {
            ...config.features,
            ...portalConfig.features,
            ...portalConfig.branding?.featureFlags
         }
      });
   }

   private async initializeRouteContextOnce(): Promise<void> {
      // Rendered only in the browser: there is no server-side configuration.

      const config = await this.api.loadRuntimeConfig();
      // Domain lookup uses the host interceptors, which need the loaded config.
      this.state.set(config);
      const pathContext = this.resolvePortalContext
         ? runtimePathContext(this.document.location.pathname)
         : null;
      if (
         !this.resolvePortalContext ||
         pathContext ||
         isLocalDevelopmentHostname(this.document.location.hostname)
      ) {
         this.state.set({ ...config, ...pathContext });
      } else {
         // A portal domain names its portal; an unknown domain has none.
         const domainContext = await this.api.resolveDomainContext();
         this.state.set({
            ...config,
            tenantId: domainContext?.portalName ?? '',
            locale: domainContext?.locale ?? config.locale
         });
      }
   }

   featureEnabled(featureId: string): boolean {
      return this.config().features[featureId]?.enabled ?? false;
   }

   channel(): RuntimeChannel {
      return this.portalChannel() ?? detectRuntimeChannel();
   }

   portalRoute(path: string): string {
      const route = path.replace(/^\/+/, '');
      const { tenantId, locale } = this.config();
      return tenantId ? `/${tenantId}/${locale}/${route}` : '/not-found';
   }
}
