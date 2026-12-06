import { normalizeClaims } from '../policy/auth-roles';

const claims = (role: string) =>
   normalizeClaims({
      authSource: 'control',
      phone: '09121234567',
      roles: [role],
      permissions: [],
      exp: 1
   });

describe('control role permissions', () => {
   it('allows admins to see users without managing them', () => {
      expect(claims('admin').permissions).toContain('users.read');
      expect(claims('admin').permissions).not.toContain('users.manage');
   });

   it('reserves user mutations for the super admin', () => {
      expect(claims('super-admin').permissions).toEqual(
         expect.arrayContaining(['users.read', 'users.manage'])
      );
      expect(claims('editor').permissions).not.toContain('users.read');
      expect(claims('viewer').permissions).not.toContain('users.read');
   });
});
