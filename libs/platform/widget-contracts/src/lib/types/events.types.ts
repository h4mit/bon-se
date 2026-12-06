/**
 * Lifecycle states that the widget host reports while resolving and
 * rendering a widget slot.
 *
 * State machine:
 *   idle → loading → loaded
 *                 ↘ error
 */
export type WidgetLoadState = 'idle' | 'loading' | 'loaded' | 'error';

// ---------------------------------------------------------------------------
// Events emitted by the widget host to the surrounding portal shell
// ---------------------------------------------------------------------------

/** Base shape shared by all host events */
export interface WidgetHostEventBase {
   widgetId: string;
}

/** Fired when the widget's custom element has been inserted into the DOM */
export interface WidgetReadyEvent extends WidgetHostEventBase {
   type: 'ready';
}

/**
 * Fired only for fatal load, mount, registration, or runtime failures.
 * Handled HTTP and domain errors remain in the widget's local UI.
 */
export interface WidgetErrorEvent extends WidgetHostEventBase {
   type: 'error';
   message: string;
   cause?: unknown;
}

/** Fired when a widget wants to navigate to a portal route */
export interface WidgetNavigateEvent extends WidgetHostEventBase {
   type: 'navigate';
   /** Relative portal route, e.g. "services/mobile-topup" */
   route: string;
}

/** Union of all events emitted by a widget host */
export type WidgetHostEvent =
   WidgetReadyEvent | WidgetErrorEvent | WidgetNavigateEvent;

/** Generic intent shape; the portal shell decides how to handle it */
export interface WidgetIntent {
   /** Intent name, e.g. "open-account", "request-loan" */
   action: string;
   /** Intent payload — schema is intent-specific */
   payload?: Record<string, unknown>;
}

export interface WidgetServiceRequest {
   serviceKey: string;
   version: string;
   path?: string;
   method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
   query?: Record<string, string | number | boolean | readonly string[]>;
   body?: unknown;
   idempotencyKey?: string;
}

/** Versioned, framework-neutral capabilities exposed by the portal host. */
export interface WidgetHostApi {
   readonly version: '1';
   /** The host supplies the mounted release identity; source-restricted actions reject unauthorized callers. */
   execute<TResult = unknown>(intent: WidgetIntent): Promise<TResult[]>;
   request<TResult = unknown>(request: WidgetServiceRequest): Promise<TResult>;
   /** Source-restricted channels may throw; event delivery is filtered by the release's capability grants. */
   subscribe(action: string, callback: (payload: unknown) => void): () => void;
}

/** Payload of the `portal.action-bar.badge` host intent. */
export interface WidgetActionBarBadgePayload {
   /** The key configured on an action-bar shortcut in Control. */
   key: string;
   /** A count (0 hides it) or a flag that shows or hides a dot. */
   value: number | boolean;
}
