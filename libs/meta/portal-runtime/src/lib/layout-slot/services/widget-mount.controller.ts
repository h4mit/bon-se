import { Injectable, inject, signal } from '@angular/core';
import { WidgetLoaderService } from '@metabase-workspace/meta/widget-runtime';
import type {
   WidgetContext,
   WidgetHostEvent
} from '@metabase-workspace/meta/widget-contracts';
import type {
   MountedWidgetHost,
   WidgetMountOptions,
   WidgetRouteChangeDetail
} from '../types/layout-slot.types';

@Injectable()
export class WidgetMountController {
   private readonly widgetLoader = inject(WidgetLoaderService);
   private readonly loadingState = signal(false);
   private readonly unavailableState = signal(false);
   private mountedElement: HTMLElement | null = null;
   private mountedHost: MountedWidgetHost | null = null;
   private eventListenerCleanup: (() => void) | null = null;
   private releaseStyles: (() => void) | null = null;
   private host: HTMLElement | null = null;

   readonly loading = this.loadingState.asReadonly();
   readonly unavailable = this.unavailableState.asReadonly();

   async mount(options: WidgetMountOptions): Promise<void> {
      this.host = options.host;
      this.loadingState.set(true);
      this.unavailableState.set(false);
      try {
         const resolution = await this.widgetLoader.resolve(options.widgetId);
         if (options.isActive()) {
            this.loadingState.set(false);
            if (resolution.success) {
               this.mountResolvedWidget(options, resolution.registration);
            } else {
               this.fail(resolution.error, options.widgetId, 'widget-loader');
            }
         }
      } catch (error) {
         if (options.isActive()) {
            this.fail(error, options.widgetId, 'widget-mount');
         }
      }
   }

   updateProperties(
      context: WidgetContext,
      config: Record<string, unknown> | null
   ): void {
      if (this.mountedElement && this.mountedHost) {
         this.assignProperties(
            this.mountedElement,
            this.mountedHost,
            context,
            config
         );
      }
   }

   teardown(): void {
      this.cleanup();
      this.loadingState.set(false);
      this.unavailableState.set(false);
   }

   private mountResolvedWidget(
      options: WidgetMountOptions,
      registration: Parameters<WidgetLoaderService['acquireStyles']>[0]
   ): void {
      this.releaseStyles = this.widgetLoader.acquireStyles(registration);
      const element = document.createElement(registration.elementTag);
      this.mountedElement = element;
      this.mountedHost = options.widgetHost;
      this.assignProperties(
         element,
         options.widgetHost,
         options.context,
         options.config
      );

      const hostEventHandler = (event: Event): void => {
         const detail = (event as CustomEvent<WidgetHostEvent>).detail;
         if (detail?.type === 'error') {
            event.stopPropagation();
            this.fail(
               detail.cause ?? detail.message,
               options.widgetId,
               'widget-event'
            );
         } else if (detail) {
            if (detail.type === 'navigate' && detail.route) {
               event.stopPropagation();
            }
            options.onHostEvent(detail);
         }
      };
      const routeEventHandler = (event: Event): void => {
         const detail = (event as CustomEvent<WidgetRouteChangeDetail>).detail;
         if (detail?.route) {
            event.stopPropagation();
            options.onRouteChange(detail.route);
         }
      };
      element.addEventListener('widget-event', hostEventHandler);
      element.addEventListener('widget-route-change', routeEventHandler);
      this.eventListenerCleanup = () => {
         element.removeEventListener('widget-event', hostEventHandler);
         element.removeEventListener('widget-route-change', routeEventHandler);
      };
      options.host.replaceChildren(element);
   }

   private assignProperties(
      element: HTMLElement,
      widgetHost: MountedWidgetHost,
      context: WidgetContext,
      config: Record<string, unknown> | null
   ): void {
      const target = element as unknown as Record<string, unknown>;
      target['widgetContext'] = context;
      target['widgetConfig'] = config;
      if (target['widgetHost'] !== widgetHost.api) {
         target['widgetHost'] = widgetHost.api;
      }
   }

   private fail(error: unknown, widgetId: string, boundary: string): void {
      this.captureError(error, widgetId, boundary);
      this.cleanup();
      this.loadingState.set(false);
      this.unavailableState.set(true);
   }

   private cleanup(): void {
      this.mountedHost?.cleanup();
      this.mountedHost = null;
      this.eventListenerCleanup?.();
      this.eventListenerCleanup = null;
      this.mountedElement?.remove();
      this.mountedElement = null;
      this.releaseStyles?.();
      this.releaseStyles = null;
      this.host?.replaceChildren();
      this.host = null;
   }

   private captureError(
      error: unknown,
      widgetId: string,
      boundary: string
   ): void {
      const telemetry = (
         window as Window & {
            MetaBaseTelemetry?: {
               captureError(
                  error: unknown,
                  context?: Record<string, unknown>
               ): void;
            };
         }
      ).MetaBaseTelemetry;
      telemetry?.captureError(error, { widgetId, boundary });
   }
}
