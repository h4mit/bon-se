import { AuthTokenVaultService } from '../service/auth-token-vault.service';

describe('AuthTokenVaultService', () => {
   const previousKey = process.env.METABASE_TOKEN_ENCRYPTION_KEY;
   const previousEnvironment = process.env.NODE_ENV;

   beforeEach(() => {
      process.env.NODE_ENV = 'test';
      process.env.METABASE_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString(
         'base64'
      );
   });

   afterAll(() => {
      process.env.NODE_ENV = previousEnvironment;
      if (previousKey === undefined)
         delete process.env.METABASE_TOKEN_ENCRYPTION_KEY;
      else process.env.METABASE_TOKEN_ENCRYPTION_KEY = previousKey;
   });

   it('encrypts tokens with authenticated encryption', () => {
      const vault = new AuthTokenVaultService();
      const encrypted = vault.encrypt('sensitive-token');

      expect(encrypted).not.toContain('sensitive-token');
      expect(vault.decrypt(encrypted)).toBe('sensitive-token');
   });

   it('rejects a tampered encrypted token', () => {
      const vault = new AuthTokenVaultService();
      const encrypted = vault.encrypt('challenge-id');
      const tampered = `${encrypted.slice(0, -1)}${encrypted.endsWith('A') ? 'B' : 'A'}`;

      expect(() => vault.decrypt(tampered)).toThrow();
   });

   it('creates stable non-reversible digests for app tokens', () => {
      const vault = new AuthTokenVaultService();

      expect(vault.digest('app-token')).toBe(vault.digest('app-token'));
      expect(vault.digest('app-token')).not.toContain('app-token');
   });
});
