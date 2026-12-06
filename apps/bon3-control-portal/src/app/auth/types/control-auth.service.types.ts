export interface ControlLoginResponse {
   csrfToken: string;
   phone: string;
   roles: string[];
   permissions: string[];
   mustChangePassword: boolean;
}

export interface ControlUserProfile {
   phone: string;
   roles: string[];
   permissions: string[];
   mustChangePassword: boolean;
}

export interface ApiEnvelope<T> {
   data: T;
}

export interface ControlSetupStatus {
   available: boolean;
}

export type SessionState = 'unknown' | 'authenticated' | 'unauthenticated';
