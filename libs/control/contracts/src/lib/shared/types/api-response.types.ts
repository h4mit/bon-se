export interface LocalizedMessage {
   fa: string;
   en: string;
}

export interface ApiResponseMeta {
   timestamp: string;
   path: string;
   method: string;
   requestId?: string;
}

export interface ApiSuccessResponse<T = unknown> {
   success: true;
   statusCode: number;
   message: LocalizedMessage;
   data: T;
   meta: ApiResponseMeta;
}

export interface ApiErrorResponse {
   success: false;
   statusCode: number;
   code: string | number;
   message: LocalizedMessage;
   details?: unknown;
   meta: ApiResponseMeta;
}
