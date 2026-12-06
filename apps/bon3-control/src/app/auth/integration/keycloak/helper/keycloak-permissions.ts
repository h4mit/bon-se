import { stringArray } from './keycloak-payload';
import type { KeycloakPayload } from '../types/keycloak-payload.types';

export const KEYCLOAK_RESOURCE_TYPES = ['page', 'widget'] as const;

/**
 * Flattens Keycloak's `{ page|widget: { resource: scopes[] } }` to
 * `type:resource:scope` keys of one type. Invalid segments are skipped.
 */
export function resourcePermissions(
   permissions: unknown,
   type: (typeof KEYCLOAK_RESOURCE_TYPES)[number]
): string[] {
   const resources =
      permissions && typeof permissions === 'object'
         ? (permissions as KeycloakPayload)[type]
         : undefined;
   if (!resources || typeof resources !== 'object') return [];
   const result: string[] = [];
   for (const [resource, scopes] of Object.entries(
      resources as KeycloakPayload
   )) {
      if (isPermissionSegment(resource, 128)) {
         for (const scope of stringArray(scopes)) {
            if (isPermissionSegment(scope, 64))
               result.push(`${type}:${resource}:${scope}`);
         }
      }
   }
   return [...new Set(result)];
}

function isPermissionSegment(value: string, maxLength: number): boolean {
   return (
      value.length > 0 &&
      value.length <= maxLength &&
      /^[\p{L}\p{N}._-]+$/u.test(value)
   );
}
