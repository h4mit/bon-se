import { PortalPasswordResetController } from '../controller/portal-password-reset.controller';
import type { PortalAccountService } from '../service/portal-account.service';
import type { AuthCookieService } from '../../session/service/auth-cookie.service';
import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';

describe('PortalPasswordResetController', () => {
   it('should be defined', () => {
      const controller = new PortalPasswordResetController(
         {} as PortalAccountService,
         {} as AuthCookieService,
         new PortalProjectPipe()
      );
      expect(controller).toBeDefined();
   });
});
