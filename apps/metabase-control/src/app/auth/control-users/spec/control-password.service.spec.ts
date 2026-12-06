import { ControlPasswordService } from '../service/control-password.service';

describe('ControlPasswordService', () => {
   const service = new ControlPasswordService();

   it('hashes with a random salt and verifies only the matching password', async () => {
      const first = await service.hash('StrongPassword123!');
      const second = await service.hash('StrongPassword123!');

      expect(first).not.toBe(second);
      await expect(service.verify('StrongPassword123!', first)).resolves.toBe(
         true
      );
      await expect(service.verify('WrongPassword123!', first)).resolves.toBe(
         false
      );
   });

   it('performs a safe failed verification for malformed hashes', async () => {
      await expect(service.verify('password', 'not-a-hash')).resolves.toBe(
         false
      );
   });
});
