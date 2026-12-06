import { validate } from 'class-validator';
import {
   CompletePartnerRegistrationDto,
   StartPartnerRegistrationDto,
   StartPortalPasswordResetDto,
   StartPortalRegistrationDto
} from '../dto/auth.dto';

describe('portal authentication DTO validation', () => {
   it('accepts an English username and a national code with a valid checksum', async () => {
      const dto = Object.assign(new StartPortalRegistrationDto(), {
         username: 'amin_1379',
         phone: '09121234567',
         nationalCode: '0013542710',
         password: 'StrongPass123!',
         passwordConfirmation: 'StrongPass123!'
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
   });

   it.each([
      ['', 0],
      [' دعوت Ab-12! ', 0],
      ['x'.repeat(129), 1],
      [12, 1]
   ])('validates optional referral code %j', async (referral_code, errors) => {
      const dto = Object.assign(new StartPortalRegistrationDto(), {
         username: 'amin_1379',
         phone: '09121234567',
         nationalCode: '0013542710',
         password: 'StrongPass123!',
         passwordConfirmation: 'StrongPass123!',
         referral_code
      });

      await expect(validate(dto)).resolves.toHaveLength(errors);
   });

   it('rejects Persian or whitespace characters in the username', async () => {
      const persian = Object.assign(new StartPortalRegistrationDto(), {
         username: 'امین',
         phone: '09121234567',
         nationalCode: '0013542710',
         password: 'StrongPass123!',
         passwordConfirmation: 'StrongPass123!'
      });
      const whitespace = Object.assign(new StartPortalRegistrationDto(), {
         ...persian,
         username: 'amin user'
      });

      expect(
         (await validate(persian)).some(error => error.property === 'username')
      ).toBe(true);
      expect(
         (await validate(whitespace)).some(
            error => error.property === 'username'
         )
      ).toBe(true);
   });

   it('rejects invalid checksums and repeated-digit national codes', async () => {
      const invalidChecksum = Object.assign(new StartPortalPasswordResetDto(), {
         phone: '09121234567',
         nationalCode: '0013546789'
      });
      const repeatedDigits = Object.assign(new StartPortalPasswordResetDto(), {
         phone: '09121234567',
         nationalCode: '1111111111'
      });

      expect(
         (await validate(invalidChecksum)).some(
            error => error.property === 'nationalCode'
         )
      ).toBe(true);
      expect(
         (await validate(repeatedDigits)).some(
            error => error.property === 'nationalCode'
         )
      ).toBe(true);
   });

   it('rejects weak passwords when creating a portal credential', async () => {
      const dto = Object.assign(new StartPortalRegistrationDto(), {
         username: 'amin_1379',
         phone: '09121234567',
         nationalCode: '0013542710',
         password: 'alllowercase1!',
         passwordConfirmation: 'alllowercase1!'
      });

      const errors = await validate(dto);

      expect(errors.some(error => error.property === 'password')).toBe(true);
      expect(
         errors.some(error => error.property === 'passwordConfirmation')
      ).toBe(true);
   });

   it('accepts the Partner registration fields from the upstream contract', async () => {
      const dto = Object.assign(new StartPartnerRegistrationDto(), {
         childNationalCode: '0023309628',
         childBirthDate: '2015-09-17',
         parentPhoneNumber: '09124587573'
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
   });

   it('requires username and matching strong password fields at completion', async () => {
      const dto = Object.assign(new CompletePartnerRegistrationDto(), {
         username: 'partner_child',
         password: 'StrongPass123!',
         passwordConfirmation: 'StrongPass123!'
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
   });
});
