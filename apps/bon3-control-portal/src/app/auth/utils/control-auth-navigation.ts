import type { ControlUserProfile } from '../types/control-auth.service.types';

export const completedControlForm = { info: Symbol('completed-control-form') };

export function controlLandingRoute(
   profile: ControlUserProfile | null,
   selectedPortalName: string
): string {
   if (!profile) return '/login';
   if (profile.mustChangePassword) return '/change-password';
   if (selectedPortalName && profile.permissions.includes('pages.read')) {
      return '/dashboard';
   }
   if (profile.permissions.includes('admin.manage')) {
      return '/services/portals';
   }
   if (profile.permissions.includes('pages.read')) {
      return '/services/docs';
   }
   if (profile.permissions.includes('users.read')) return '/users';
   return '/login';
}
