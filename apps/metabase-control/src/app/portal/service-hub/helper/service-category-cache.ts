import type { ServiceCategoryCacheScope } from '../types/service-category-cache.types';
import { createHash } from 'node:crypto';

export function serviceCategoryCacheKey(
   scope: ServiceCategoryCacheScope
): string {
   return `${serviceCategoryCachePrefix(scope.portalName)}${scope.lang}:${scope.channel}:${hash(
      JSON.stringify({
         user: scope.userScope,
         kycLevel: scope.kycLevel ?? null,
         roles: scope.roles.slice().sort(),
         permissions: scope.permissions.slice().sort()
      })
   )}`;
}

/** Prefix of every cached service menu, across all portals. */
export const SERVICE_MENU_CACHE_PREFIX = 'metabase:service-category:v3:';

export function serviceCategoryCachePrefix(portalName: string): string {
   return `${SERVICE_MENU_CACHE_PREFIX}${safe(portalName)}:`;
}

function hash(value: string): string {
   return createHash('sha256').update(value).digest('hex').slice(0, 20);
}

function safe(value: string): string {
   return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-');
}
