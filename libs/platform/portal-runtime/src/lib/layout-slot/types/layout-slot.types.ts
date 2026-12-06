import type {
   WidgetAuthSessionAction,
   WidgetAuthSessionResponse,
   WidgetContext,
   WidgetHostApi,
   WidgetHostEvent
} from '@bon3/widget-contracts';

export type AuthWidgetSessionHandler = (
   action: WidgetAuthSessionAction,
   sourceServiceId: string,
   assertMounted: () => void
) => Promise<WidgetAuthSessionResponse>;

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
