import type { AudienceRestricted } from '../types/audience.policy.types';
import type { ViewerClaims } from '@metabase-workspace/control/contracts';

/**
 * Users are matched by username, roles by any overlap, and permissions must
 * all be held. An item without restrictions is public.
 */
export function canViewAudience(
   item: AudienceRestricted,
   claims: Pick<ViewerClaims, 'username' | 'roles' | 'permissions'> | null
): boolean {
   const roles = item.visibleRoles ?? [];
   const users = item.visibleUsers ?? [];
   const permissions = item.requiredPermissions ?? [];
   if (!roles.length && !users.length && !permissions.length) return true;
   if (!claims) return false;
   const byUser = !users.length || users.includes(claims.username);
   const byRole =
      !roles.length || roles.some(role => claims.roles.includes(role));
   const byPermission =
      !permissions.length ||
      permissions.every(permission => claims.permissions.includes(permission));
   return byUser && byRole && byPermission;
}
