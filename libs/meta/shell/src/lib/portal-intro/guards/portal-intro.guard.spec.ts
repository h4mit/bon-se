import { TestBed } from '@angular/core/testing';
import {
   ActivatedRouteSnapshot,
   convertToParamMap,
   RedirectCommand,
   Router
} from '@angular/router';
import { PortalAuthPresentationService } from '../../portal-auth/services/portal-auth-presentation.service';
import { PortalAuthService } from '../../portal-auth/services/portal-auth.service';
import { portalAuthFeatureGuard } from './portal-intro.guard';

describe('portalAuthFeatureGuard', () => {
   const presentations = {
      load: jest.fn().mockResolvedValue('ready'),
      presentation: jest.fn()
   };
   const auth = { hasVerifiedSession: jest.fn() };
   const router = {
      getCurrentNavigation: jest.fn(),
      createUrlTree: jest.fn((commands: string[]) => ({ commands }))
   };
   const route = {
      paramMap: convertToParamMap({ portalName: 'metabank', lang: 'fa' }),
      data: { authFeature: 'loginEnabled' },
      parent: null
   } as unknown as ActivatedRouteSnapshot;

   beforeEach(() => {
      jest.clearAllMocks();
      presentations.presentation.mockReturnValue({
         authenticationRequired: true,
         loginEnabled: true
      });
      auth.hasVerifiedSession.mockResolvedValue(false);
      router.getCurrentNavigation.mockReturnValue({ id: 7 });
      TestBed.configureTestingModule({
         providers: [
            {
               provide: PortalAuthPresentationService,
               useValue: presentations
            },
            { provide: PortalAuthService, useValue: auth },
            { provide: Router, useValue: router }
         ]
      });
   });

   const run = () =>
      TestBed.runInInjectionContext(() =>
         portalAuthFeatureGuard(route, {} as never)
      );

   it('sends a viewer with a valid session to the dashboard, replacing the auth URL', async () => {
      auth.hasVerifiedSession.mockResolvedValue(true);

      const result = await run();

      expect(result).toBeInstanceOf(RedirectCommand);
      expect((result as RedirectCommand).redirectTo).toEqual({
         commands: ['/', 'metabank', 'fa', 'dashboard']
      });
      expect((result as RedirectCommand).navigationBehaviorOptions).toEqual({
         replaceUrl: true
      });
      expect(auth.hasVerifiedSession).toHaveBeenCalledWith(7);
      expect(presentations.load).not.toHaveBeenCalled();
   });

   it('keeps a signed-in viewer pressing Back on the dashboard', async () => {
      auth.hasVerifiedSession.mockResolvedValue(true);
      router.getCurrentNavigation.mockReturnValue({
         id: 8,
         trigger: 'popstate'
      });

      const result = await run();

      expect((result as RedirectCommand).redirectTo).toEqual({
         commands: ['/', 'metabank', 'fa', 'dashboard']
      });
   });

   it('lets a viewer without a confirmed session reach the auth page', async () => {
      expect(await run()).toBe(true);
   });

   it('still redirects when the feature is disabled', async () => {
      presentations.presentation.mockReturnValue({
         authenticationRequired: true,
         loginEnabled: false
      });

      expect(await run()).toEqual({
         commands: ['/', 'metabank', 'fa', 'login']
      });
   });
});
