import type {
   UpstreamErrorCode,
   UpstreamValidationIssue
} from '../../../shared/errors/types/safe-upstream-error.types';

export interface ProxyBusinessResponseInput {
   body: Buffer;
   contentType: string | null;
   upstreamStatus: number;
   wwwAuthenticate?: string | null;
   path: string;
   method: string;
   requestId?: string;
   upstreamRequestId?: string;
}

export interface ProxyBusinessErrorResponse {
   success: false;
   statusCode: number;
   code: UpstreamErrorCode;
   message: { fa: string; en: string };
   details: {
      source: 'proxy';
      upstream: {
         statusCode: number;
         requestId?: string;
         code?: UpstreamErrorCode;
         responseCode?: string | number;
         validation?: UpstreamValidationIssue[];
      };
   };
   meta: {
      timestamp: string;
      path: string;
      method: string;
      requestId?: string;
   };
}
