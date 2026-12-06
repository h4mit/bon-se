import { PortalUserThemeSchema } from './portal-user-theme.schema';

describe('PortalUserThemeSchema', () => {
   it('keeps one preference per user and portal', () => {
      expect(PortalUserThemeSchema.indexes()).toContainEqual([
         { userId: 1, portalName: 1 },
         { unique: true, name: 'portal_user_theme_owner_unique' }
      ]);
   });
});
