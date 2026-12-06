export type SupportedLocale = 'fa' | 'en';
export type KycLevel = 'registered' | 'verified';

export interface AuthClaims {
   authSource?: 'control' | 'portal';
   subject?: string;
   phone: string;
   roles: string[];
   permissions: string[];
   mustChangePassword?: boolean;
   kycLevel?: KycLevel;
   exp: number;
}

export interface KeycloakTokenSet {
   accessToken: string;
   refreshToken: string;
   expiresIn: number;
   refreshExpiresIn: number;
   tokenType: string;
   idToken?: string;
   scope?: string;
}

export interface KeycloakIdentity {
   subject: string;
   phone: string;
   email?: string;
   displayName?: string;
   roles: string[];
   groups: string[];
   permissions: string[];
   kycLevel?: KycLevel;
}

/** @deprecated Use KeycloakTokenSet. */
export type MetapodTokenSet = KeycloakTokenSet;
/** @deprecated Use KeycloakIdentity. */
export type MetapodIdentity = KeycloakIdentity;

export interface AuthLoginResult {
   claims: AuthClaims;
   tokens: KeycloakTokenSet;
   identity: KeycloakIdentity;
   profile: Record<string, unknown>;
}

/**
 * Every grantable page and widget permission of a portal's Keycloak project,
 * as `page:<resource>:<scope>` / `widget:<resource>:<scope>` keys (the same
 * keys a signed-in viewer's `permissions` hold).
 */
export interface PortalPermissionCatalog {
   page: string[];
   widget: string[];
}
