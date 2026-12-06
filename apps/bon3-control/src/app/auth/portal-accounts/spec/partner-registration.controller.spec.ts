import { BadRequestException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PartnerRegistrationController } from '../controller/partner-registration.controller';
import type { PartnerRegistrationService } from '../service/partner-registration.service';
import type { AuthCookieService } from '../../session/service/auth-cookie.service';
import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';

describe('PartnerRegistrationController', () => {
   const registration = {
      start: jest.fn().mockResolvedValue({
         challengeId: 'challenge-1',
         expiresIn: 120,
         otpLength: 5
      }),
      verify: jest.fn().mockResolvedValue(undefined),
      resend: jest.fn().mockResolvedValue(undefined),
      complete: jest.fn().mockResolvedValue(undefined)
   } as unknown as jest.Mocked<PartnerRegistrationService>;
   const cookies = {
      preventCaching: jest.fn(),
      setPartnerRegistrationChallenge: jest.fn(),
      partnerRegistrationChallenge: jest.fn().mockReturnValue('challenge-1'),
      clearPartnerRegistrationChallenge: jest.fn()
   } as unknown as jest.Mocked<AuthCookieService>;
   const controller = new PartnerRegistrationController(
      registration,
      cookies,
      new PortalProjectPipe()
   );
   const response = {} as Response;
   const request = { cookies: {} } as Request;

   beforeEach(() => jest.clearAllMocks());

   it('keeps the upstream challenge id in the sealed cookie', async () => {
      const dto = {
         childNationalCode: '0023309628',
         childBirthDate: '2015-09-17',
         parentPhoneNumber: '09124587573'
      };

      await expect(controller.start('partner', dto, response)).resolves.toEqual(
         {
            parentPhoneNumber: '09124587573',
            expiresIn: 120,
            otpLength: 5
         }
      );
      expect(registration.start).toHaveBeenCalledWith(dto);
      expect(cookies.setPartnerRegistrationChallenge).toHaveBeenCalledWith(
         response,
         'challenge-1'
      );
   });

   it('completes account activation without creating a session', async () => {
      const dto = {
         username: 'partner_child',
         password: 'StrongPass123!',
         passwordConfirmation: 'StrongPass123!'
      };

      await expect(
         controller.complete('partner', request, dto, response)
      ).resolves.toEqual({ ok: true });
      expect(registration.complete).toHaveBeenCalledWith('challenge-1', dto);
      expect(cookies.clearPartnerRegistrationChallenge).toHaveBeenCalledWith(
         response
      );
   });

   it('rejects mismatched completion passwords', async () => {
      await expect(
         controller.complete(
            'partner',
            request,
            {
               username: 'partner_child',
               password: 'StrongPass123!',
               passwordConfirmation: 'DifferentPass123!'
            },
            response
         )
      ).rejects.toBeInstanceOf(BadRequestException);
   });
});
