import type { LocalizedMessage } from '@metabase-workspace/control/contracts';

export type UpstreamErrorCode = string | number;

export interface LegacyUpstreamErrorDetail {
   message: string;
   stackTrace: string | null;
   code: string | null;
   exceptionCode: string;
}

export interface LegacyUpstreamErrorResponse {
   inputArguments: unknown;
   response: unknown;
   responseCode: number;
   errorDetail: LegacyUpstreamErrorDetail;
}

export interface StandardUpstreamErrorResponse {
   requestId: string;
   data: unknown;
   error: string;
   success: false;
   code: number;
}

/** One field failure from `{ success: false, error: { details: [...] } }`. */
export interface UpstreamValidationIssue {
   path: string;
   code: string;
   message?: LocalizedMessage;
}

export interface SafeUpstreamError {
   code?: UpstreamErrorCode;
   message?: LocalizedMessage;
   requestId?: string;
   validation?: UpstreamValidationIssue[];
}
