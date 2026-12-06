export interface MetapodRequest {
   method: 'GET' | 'POST';
   /** Defaults to the caller's Metapod token from the request context. */
   accessToken?: string;
   /** Sends no token at all, for Metapod's public endpoints. */
   anonymous?: boolean;
   body?: unknown;
}

export interface MetapodEnvelope<T> {
   success: boolean;
   data: T;
}
