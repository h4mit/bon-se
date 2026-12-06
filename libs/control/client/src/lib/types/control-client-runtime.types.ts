export interface ControlClientRuntimeConfig {
   tenantId: string;
   locale: string;
}

export interface ControlClientRuntime {
   config(): ControlClientRuntimeConfig;
   channel(): string;
   portalRoute(path: string): string;
   /**
    * Opaque identity of the signed-in portal user (or anonymous). Responses
    * that the BFF filters per user are cached under this key, so a login,
    * logout or KYC change never reuses another viewer's cached result.
    */
   viewer?(): string;
}
