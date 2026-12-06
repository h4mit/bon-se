export type ApplicationErrorCategory =
   | 'bad_request'
   | 'unauthorized'
   | 'forbidden'
   | 'not_found'
   | 'conflict'
   | 'too_large'
   | 'bad_gateway'
   | 'unavailable'
   | 'timeout'
   | 'internal';

export interface ApplicationErrorOptions {
   details?: unknown;
   cause?: unknown;
   diagnostics?: ApplicationErrorDiagnostics;
}

export type ErrorBoundary = 'application' | 'dependency';

/**
 * Safe, structured fields intended for operational logs only.
 * Never put credentials, payloads, object keys, or upstream URLs here.
 */
export interface ApplicationErrorDiagnostics {
   boundary: ErrorBoundary;
   component: string;
   operation: string;
   failureKind: string;
   dependency?: string;
   upstreamStatus?: number;
   upstreamRequestId?: string;
   causeCode?: string;
   retryable: boolean;
}
