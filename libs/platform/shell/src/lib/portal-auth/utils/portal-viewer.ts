import { HttpHeaders } from '@angular/common/http';
import type { PortalUserProfile } from '../types/portal-auth.service.types';

/**
 * Identifies the signed-in session and what it grants, from two readable
 * cookies: `b3_csrf` is new for every session and cleared on logout;
 * `b3_viewer` changes when the BFF reissues the access token with other
 * roles or KYC level (e.g. after KYC). A change tells the host to reload the
 * profile and per-user data without a request. Null when signed out.
 */
export function readSessionMarker(): string | null {
   const csrf = readSessionCsrf();
   return csrf ? `${csrf}|${readCookie('b3_viewer') ?? ''}` : null;
}

export function readSessionCsrf(): string | null {
   return readCookie('b3_csrf');
}

/** Undefined without the cookie, which also means there is no session. */
export function sessionCsrfHeaders(): HttpHeaders | undefined {
   const token = readSessionCsrf();
   return token
      ? new HttpHeaders({ 'x-csrf-token': decodeURIComponent(token) })
      : undefined;
}

function readCookie(name: string): string | null {
   if (typeof document === 'undefined') return null;
   const cookie = document.cookie
      .split(';')
      .map(value => value.trim())
      .find(value => value.startsWith(`${name}=`));
   return cookie ? cookie.slice(name.length + 1) || null : null;
}

/**
 * The profile's Keycloak widget grants (`permissions.widget`) as
 * `resource -> scopes`, dropping malformed entries; empty when signed out.
 */
export function widgetPermissions(
   profile: PortalUserProfile | null
): Record<string, readonly string[]> {
   const widget = profile?.permissions?.['widget'];
   if (!widget || typeof widget !== 'object' || Array.isArray(widget))
      return {};
   const result: Record<string, readonly string[]> = {};
   for (const [resource, scopes] of Object.entries(widget)) {
      if (Array.isArray(scopes))
         result[resource] = scopes.filter(
            (scope): scope is string => typeof scope === 'string'
         );
   }
   return result;
}

/** Everything the BFF uses to filter per-user responses. */
export function viewerKey(profile: PortalUserProfile): string {
   const roles = [...(profile.roles ?? [])].sort().join(',');
   const permissions = Object.entries(profile.permissions ?? {})
      .map(([name, value]) => `${name}=${JSON.stringify(value)}`)
      .sort()
      .join(',');
   return `user:${profile.phone}:${profile.kyc_level ?? 'none'}:${roles}:${permissions}`;
}
