import { BadRequestException } from '@nestjs/common';
import type { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import type { AccessTokenService } from '../../access/service/access-token.service';
import type { MetapodAuthClient } from '../../integration/metapod/client/metapod-auth.client';
import type { PortalSessionRepository } from '../repository/portal-session.repository';
import { PortalSessionService } from '../service/portal-session.service';

describe('PortalSessionService first password', () => {
   const metapod = { verifyOtp: jest.fn(), setFirstPassword: jest.fn() };
   const sessions = { saveLogin: jest.fn() };

   function service(): PortalSessionService {
      return new PortalSessionService(
         metapod as unknown as MetapodAuthClient,
         sessions as unknown as PortalSessionRepository,
         {} as AccessTokenService,
         {} as PortalCatalogService
      );
   }

   beforeEach(() => {
      jest.resetAllMocks();
      metapod.setFirstPassword.mockResolvedValue(undefined);
   });

   it('opens no session when Metapod requires a password change', async () => {
      metapod.verifyOtp.mockResolvedValue({
         kind: 'password_change_required',
         passwordChangeToken: 'change-token',
         expiresIn: 300
      });

      await expect(
         service().completeLogin(
            {
               challengeId: 'login-challenge',
               loginIdentifier: '0099000016',
               portalName: 'internetbank'
            },
            '00000',
            {}
         )
      ).resolves.toEqual({
         kind: 'password_change_required',
         passwordChangeToken: 'change-token',
         expiresIn: 300
      });
      expect(sessions.saveLogin).not.toHaveBeenCalled();
   });

   it('sends the first password with its one-time token', async () => {
      await service().setFirstPassword('change-token', {
         password: 'NewPassword1!',
         passwordConfirmation: 'NewPassword1!'
      });

      expect(metapod.setFirstPassword).toHaveBeenCalledWith(
         'change-token',
         'NewPassword1!'
      );
   });

   it('rejects a confirmation that does not match before calling Metapod', async () => {
      await expect(
         service().setFirstPassword('change-token', {
            password: 'NewPassword1!',
            passwordConfirmation: 'OtherPassword1!'
         })
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(metapod.setFirstPassword).not.toHaveBeenCalled();
   });
});
