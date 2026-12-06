export interface LocalizedApiMessage {
   fa: string;
   en: string;
}

export interface ApiResponseEnvelope<T = unknown> {
   success: boolean;
   statusCode: number;
   message: LocalizedApiMessage;
   data?: T;
   code?: string | number;
   details?: unknown;
   meta?: {
      timestamp: string;
      path: string;
      method: string;
      requestId?: string;
   };
}
