import { Logger } from '@nestjs/common';
import { CsrfGuard } from '../guard/csrf.guard';

describe('CsrfGuard', () => {
   const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false)
   };

   afterEach(() => jest.restoreAllMocks());

   it('logs only CSRF state when a mutation is rejected', () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      const guard = new CsrfGuard(reflector as never, new Logger());
      const context = {
         getHandler: () => undefined,
         getClass: () => undefined,
         switchToHttp: () => ({
            getRequest: () => ({
               method: 'POST',
               path: '/api/services/v1/registry/issueCity',
               cookies: { b3_csrf: 'cookie-secret' },
               headers: {}
            })
         })
      };

      expect(() => guard.canActivate(context as never)).toThrow('csrf_invalid');
      expect(warn).toHaveBeenCalledWith(
         expect.objectContaining({
            event: 'csrf.rejected',
            hasCookie: true,
            hasHeader: false,
            matches: false
         })
      );
      expect(JSON.stringify(warn.mock.calls)).not.toContain('cookie-secret');
   });

   it('allows proxy routes explicitly marked as CSRF-exempt', () => {
      const exemptReflector = {
         getAllAndOverride: jest
            .fn()
            .mockReturnValueOnce(false)
            .mockReturnValueOnce(true)
      };
      const guard = new CsrfGuard(exemptReflector as never, new Logger());
      const context = {
         getHandler: () => undefined,
         getClass: () => undefined,
         switchToHttp: () => ({
            getRequest: () => ({ method: 'POST', cookies: {}, headers: {} })
         })
      };

      expect(guard.canActivate(context as never)).toBe(true);
   });
});
