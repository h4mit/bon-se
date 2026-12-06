import { stringArray } from './metapod-payload';
import type { MetapodPayload } from '../types/metapod-payload.types';

export const METAPOD_RESOURCE_TYPES = ['page', 'widget'] as const;

/**
 * Flattens Metapod's `{ page|widget: { resource: scopes[] } }` to
 * `type:resource:scope` keys of one type. Invalid segments are skipped.
 */
export function resourcePermissions(
   permissions: unknown,
   type: (typeof METAPOD_RESOURCE_TYPES)[number]
): string[] {
   const resources =
      permissions && typeof permissions === 'object'
         ? (permissions as MetapodPayload)[type]
         : undefined;
   if (!resources || typeof resources !== 'object') return [];
   const result: string[] = [];
   for (const [resource, scopes] of Object.entries(
      resources as MetapodPayload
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
