export interface PortalLoginChallenge {
   username: string;
   expiresIn: number;
   otpLength: number;
}

export interface PortalPasswordResetChallenge {
   phone: string;
   nationalCode: string;
   expiresIn: number;
   otpLength: number;
}

export interface StartResponse {
   expiresIn?: number;
   otpLength?: number;
}

export interface ApiEnvelope<T> {
   data: T;
}

export interface PortalUserProfile {
   portalName?: string;
   phone: string;
   roles?: string[];
   permissions?: Record<string, unknown>;
   capabilities?: string[];
   kyc_level?: 'registered' | 'verified' | null;
   attributes?: Record<string, string>;
}

export interface PortalSessionReference {
   portalName: string;
   phone: string;
   csrf: string;
   token: string;
}
