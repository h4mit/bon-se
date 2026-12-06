import { PortalRegistrationController } from '../controller/portal-registration.controller';
import type { PortalAccountService } from '../service/portal-account.service';
import type { AuthCookieService } from '../../session/service/auth-cookie.service';
import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';

describe('PortalRegistrationController', () => {
   it('should be defined', () => {
      const controller = new PortalRegistrationController(
         {} as PortalAccountService,
         {} as AuthCookieService,
         new PortalProjectPipe()
      );
      expect(controller).toBeDefined();
   });
});
