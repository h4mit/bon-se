import {
   afterRenderEffect,
   ChangeDetectionStrategy,
   Component,
   ElementRef,
   effect,
   inject,
   input,
   output,
   signal,
   viewChild
} from '@angular/core';
import {
   type WidgetConfig,
   type WidgetContext,
   type WidgetHostEvent,
   type WidgetLoadState
} from '@metabase-workspace/meta/widget-contracts';
import { WidgetLoaderService } from '../loader/services/widget-loader.service';

/** Hosts installed and remotely loaded custom-element widgets. */
@Component({
   selector: 'lib-widget-host',
   standalone: true,
   imports: [],
   changeDetection: ChangeDetectionStrategy.OnPush,
   templateUrl: './widget-host.component.html',
   styleUrl: './widget-host.component.scss'
})
export class WidgetHostComponent {
   private readonly widgetLoader = inject(WidgetLoaderService);
   private readonly containerRef =
      viewChild<ElementRef<HTMLElement>>('widgetContainer');

   readonly widgetId = input.required<string>();
   readonly context = input<WidgetContext | null>(null);
   readonly config = input<WidgetConfig | null>(null);
   readonly widgetEvent = output<WidgetHostEvent>();

   readonly loadState = signal<WidgetLoadState>('idle');
   readonly errorMessage = signal<string | null>(null);

   private mountedElement: HTMLElement | null = null;
   private eventListenerCleanup: (() => void) | null = null;
   private releaseStyles: (() => void) | null = null;

   constructor() {
      afterRenderEffect(onCleanup => {
         const widgetId = this.widgetId();
         this.teardown();
         let active = true;
         onCleanup(() => {
            active = false;
            this.teardown();
         });
         void this.resolve(widgetId, () => active);
      });

      effect(() => {
         const context = this.context();
         const config = this.config();
         if (this.mountedElement) {
            this.assignWidgetProperties(this.mountedElement, context, config);
         }
      });
   }

   private async resolve(
      widgetId: string,
      isActive: () => boolean
   ): Promise<void> {
      this.loadState.set('loading');
      this.errorMessage.set(null);

      const resolution = await this.widgetLoader.resolve(widgetId);
      if (isActive()) {
         if (!resolution.success) {
            this.setError(resolution.error, widgetId);
         } else {
            this.loadState.set('loaded');
            this.releaseStyles = this.widgetLoader.acquireStyles(
               resolution.registration
            );
            this.mount(resolution.registration.elementTag, widgetId);
         }
      }
   }

   private mount(elementTag: string, widgetId: string): void {
      const container = this.containerRef()?.nativeElement;
      if (container) {
         const element = document.createElement(elementTag);
         this.assignWidgetProperties(element, this.context(), this.config());

         const handler = (event: Event) => {
            const widgetEvent = event as CustomEvent<WidgetHostEvent>;
            if (widgetEvent.detail.type === 'error') {
               this.captureWidgetError(
                  widgetEvent.detail.cause ?? widgetEvent.detail.message,
                  widgetId,
                  'widget-event'
               );
            }
            this.widgetEvent.emit(widgetEvent.detail);
         };
         element.addEventListener('widget-event', handler);
         this.eventListenerCleanup = () =>
            element.removeEventListener('widget-event', handler);

         container.replaceChildren(element);
         this.mountedElement = element;
         this.widgetEvent.emit({ type: 'ready', widgetId });
      }
   }

   private assignWidgetProperties(
      element: HTMLElement,
      context: WidgetContext | null,
      config: WidgetConfig | null
   ): void {
      const target = element as unknown as Record<string, unknown>;
      target['widgetContext'] = context;
      target['widgetConfig'] = config;
   }

   private setError(message: string, widgetId: string): void {
      this.loadState.set('error');
      this.errorMessage.set(message);
      this.widgetEvent.emit({ type: 'error', widgetId, message });
      this.captureWidgetError(message, widgetId, 'widget-loader');
   }

   private captureWidgetError(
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

   private teardown(): void {
      this.releaseStyles?.();
      this.releaseStyles = null;
      this.eventListenerCleanup?.();
      this.eventListenerCleanup = null;
      this.mountedElement?.remove();
      this.mountedElement = null;
      this.loadState.set('idle');
      this.errorMessage.set(null);
   }
}
