import type {
   WidgetContext,
   WidgetHostApi,
   WidgetHostEvent
} from '@metabase-workspace/meta/widget-contracts';

export interface WidgetRouteChangeDetail {
   route: string;
}

export interface MountedWidgetHost {
   api: WidgetHostApi;
   cleanup(): void;
}

export interface WidgetMountOptions {
   host: HTMLElement;
   widgetId: string;
   widgetHost: MountedWidgetHost;
   context: WidgetContext;
   config: Record<string, unknown> | null;
   isActive(): boolean;
   onHostEvent(event: WidgetHostEvent): void;
   onRouteChange(route: string): void;
}
