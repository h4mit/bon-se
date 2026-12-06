import { type JwtService } from '@nestjs/jwt';
import { AccessTokenService } from '../service/access-token.service';

describe('AccessTokenService', () => {
   const jwt = {
      sign: jest.fn(() => 'signed-token'),
      verify: jest.fn()
   } as unknown as jest.Mocked<JwtService>;
   const service = new AccessTokenService(jwt);

   beforeEach(() => jest.clearAllMocks());

   it('always signs internal access tokens with JWT', () => {
      const claims = service.issuePortalClaims(
         '09121234567',
         ['admin'],
         ['pages.read']
      );

      expect(service.encode(claims)).toBe('signed-token');
      expect(jwt.sign).toHaveBeenCalledWith({
         ...claims,
         jti: expect.any(String)
      });
   });

   it('always verifies internal access tokens as JWT', () => {
      const claims = {
         authSource: 'control' as const,
         phone: '09121234567',
         roles: ['admin'],
         permissions: ['pages.read'],
         exp: Math.floor(Date.now() / 1000) + 60
      };
      jwt.verify.mockReturnValue(claims);

      expect(service.decode('signed-token')).toMatchObject({
         ...claims,
         permissions: expect.arrayContaining(claims.permissions)
      });
      expect(jwt.verify).toHaveBeenCalledWith('signed-token');
   });

   it('rejects an expired token', () => {
      jwt.verify.mockReturnValue({
         authSource: 'portal',
         phone: '09121234567',
         roles: [],
         permissions: [],
         exp: Math.floor(Date.now() / 1000) - 1
      });

      expect(() => service.decode('signed-token')).toThrow('invalid_token');
   });
});
