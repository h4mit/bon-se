import type { ControlPermission } from '../types/auth-roles.types';
import { type AuthClaims } from '@metabase-workspace/control/contracts';

export const CONTROL_PERMISSIONS = [
   'admin.manage',
   'users.read',
   'users.manage',
   'pages.read',
   'pages.write',
   'widgets.write',
   'intent.publish'
] as const;

const ROLE_PERMISSIONS: Record<string, readonly ControlPermission[]> = {
   'super-admin': [
      'admin.manage',
      'users.read',
      'users.manage',
      'pages.read',
      'pages.write',
      'widgets.write',
      'intent.publish'
   ],
   admin: [
      'admin.manage',
      'users.read',
      'pages.read',
      'pages.write',
      'widgets.write',
      'intent.publish'
   ],
   editor: ['pages.read', 'pages.write', 'widgets.write', 'intent.publish'],
   viewer: ['pages.read']
};

export function supportedRoles(): string[] {
   return Object.keys(ROLE_PERMISSIONS);
}

export function backendRoles(roles: string[]): string[] {
   return [
      ...new Set(
         roles.filter(
            role =>
               role.length > 0 &&
               role.length <= 128 &&
               /^[\p{L}\p{N}._-]+$/u.test(role)
         )
      )
   ];
}

export function normalizeClaims(claims: AuthClaims): AuthClaims {
   const uniqueRoles = backendRoles(claims.roles);
   const rolePermissions = uniqueRoles.flatMap(
      role => ROLE_PERMISSIONS[role] ?? []
   );
   return {
      ...claims,
      roles: uniqueRoles,
      permissions: [
         ...new Set(
            [...claims.permissions, ...rolePermissions].filter(
               permission =>
                  CONTROL_PERMISSIONS.includes(
                     permission as ControlPermission
                  ) ||
                  /^(page|widget):[^:]{1,128}:[^:]{1,64}$/u.test(permission)
            )
         )
      ]
   };
}
