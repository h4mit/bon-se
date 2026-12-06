import { type ControlUserRepository } from '../repository/control-user.repository';
import { type ControlPasswordService } from '../service/control-password.service';
import { ControlUserService } from '../service/control-user.service';

describe('ControlUserService', () => {
   const repository = {
      findCredentialsByPhone: jest.fn(),
      markLogin: jest.fn(),
      setupAvailable: jest.fn(),
      createInitialSuperAdmin: jest.fn()
   } as unknown as jest.Mocked<ControlUserRepository>;
   const passwords = {
      hash: jest.fn(),
      verify: jest.fn()
   } as unknown as jest.Mocked<ControlPasswordService>;
   const service = new ControlUserService(repository, passwords);
   beforeEach(() => {
      jest.clearAllMocks();
   });

   it('returns a generic login failure for an unknown user', async () => {
      repository.findCredentialsByPhone.mockResolvedValue(null);
      passwords.verify.mockResolvedValue(false);

      await expect(
         service.authenticate('09121234567', 'WrongPassword')
      ).rejects.toThrow('control_login_failed');
      expect(passwords.verify).toHaveBeenCalledWith('WrongPassword', undefined);
   });

   it('creates the only initial super admin and requires a password change', async () => {
      repository.setupAvailable.mockResolvedValue(true);
      passwords.hash.mockResolvedValue('password-hash');
      repository.createInitialSuperAdmin.mockResolvedValue({
         id: '507f1f77bcf86cd799439011',
         phone: '09121234567',
         role: 'super-admin',
         active: true,
         mustChangePassword: true
      });

      const result = await service.setupInitialSuperAdmin(
         '09121234567',
         'InitialPassword'
      );

      expect(repository.createInitialSuperAdmin).toHaveBeenCalledWith({
         phone: '09121234567',
         passwordHash: 'password-hash'
      });
      expect(result.claims.roles).toEqual(['super-admin']);
      expect(result.mustChangePassword).toBe(true);
   });

   it('rejects setup after any control user exists', async () => {
      repository.setupAvailable.mockResolvedValue(false);

      await expect(
         service.setupInitialSuperAdmin('09121234567', 'InitialPassword')
      ).rejects.toThrow('control_setup_completed');
      expect(passwords.hash).not.toHaveBeenCalled();
   });
});
