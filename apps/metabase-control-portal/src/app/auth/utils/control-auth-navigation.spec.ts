import { controlLandingRoute } from './control-auth-navigation';

describe('controlLandingRoute', () => {
   it('requires a password change before any protected page', () => {
      expect(
         controlLandingRoute(
            {
               phone: '09120000000',
               roles: ['viewer'],
               permissions: ['pages.read'],
               mustChangePassword: true
            },
            'metabank'
         )
      ).toBe('/change-password');
   });

   it('opens dashboard when the user has read access and a selected portal', () => {
      expect(
         controlLandingRoute(
            {
               phone: '09120000000',
               roles: ['viewer'],
               permissions: ['pages.read'],
               mustChangePassword: false
            },
            'metabank'
         )
      ).toBe('/dashboard');
   });

   it('sends admin to portal management when no portal is selected', () => {
      expect(
         controlLandingRoute(
            {
               phone: '09120000000',
               roles: ['admin'],
               permissions: ['pages.read', 'admin.manage'],
               mustChangePassword: false
            },
            ''
         )
      ).toBe('/services/portals');
   });

   it('sends editor and viewer to an accessible page when no portal is selected', () => {
      expect(
         controlLandingRoute(
            {
               phone: '09120000000',
               roles: ['editor'],
               permissions: ['pages.read', 'pages.write'],
               mustChangePassword: false
            },
            ''
         )
      ).toBe('/services/docs');
   });
});
