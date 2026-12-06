import type { Response } from 'express';
import type { AccessTokenService } from '../../access/service/access-token.service';
import type { ControlUserService } from '../../control-users/service/control-user.service';
import type { AuthCookieService } from '../service/auth-cookie.service';
import { ControlAuthController } from '../controller/control-auth.controller';

function setup(
   controlUsers: Partial<Record<keyof ControlUserService, jest.Mock>>
) {
   const tokens = { encode: jest.fn(() => 'app-token') };
   const cookies = {
      preventCaching: jest.fn(),
      clearAuth: jest.fn(),
      setAccess: jest.fn(),
      setCsrf: jest.fn(() => 'csrf-token')
   };
   const controller = new ControlAuthController(
      controlUsers as unknown as ControlUserService,
      tokens as unknown as AccessTokenService,
      cookies as unknown as AuthCookieService
   );
   return { controller, cookies };
}

describe('ControlAuthController', () => {
   it('stores the app token in an HttpOnly cookie and returns only profile data', async () => {
      const authenticate = jest.fn().mockResolvedValue({
         claims: {
            authSource: 'control',
            phone: '09121234567',
            roles: ['admin'],
            permissions: ['admin.manage'],
            exp: 1
         },
         mustChangePassword: false
      });
      const { controller, cookies } = setup({ authenticate });

      const response = await controller.login(
         { phone: '09121234567', password: 'LocalPass123!' },
         {} as Response
      );

      expect(authenticate).toHaveBeenCalledWith('09121234567', 'LocalPass123!');
      expect(cookies.clearAuth).toHaveBeenCalledWith(expect.anything());
      expect(cookies.setAccess).toHaveBeenCalledWith(
         expect.anything(),
         'app-token'
      );
      expect(response).toEqual({
         phone: '09121234567',
         roles: ['admin'],
         permissions: ['admin.manage'],
         mustChangePassword: false,
         csrfToken: 'csrf-token'
      });
      expect(response).not.toHaveProperty('accessToken');
   });

   it('creates the initial super admin and only returns profile data', async () => {
      const setupInitialSuperAdmin = jest.fn().mockResolvedValue({
         claims: {
            authSource: 'control',
            phone: '09121234567',
            roles: ['super-admin'],
            permissions: ['admin.manage', 'users.manage'],
            mustChangePassword: true,
            exp: 1
         },
         mustChangePassword: true
      });
      const { controller, cookies } = setup({ setupInitialSuperAdmin });

      const response = await controller.setup(
         { phone: '09121234567', password: 'InitialPassword' },
         {} as Response
      );

      expect(response.roles).toEqual(['super-admin']);
      expect(response.mustChangePassword).toBe(true);
      expect(response).not.toHaveProperty('accessToken');
      expect(cookies.setAccess).toHaveBeenCalledWith(
         expect.anything(),
         'app-token'
      );
   });
});
