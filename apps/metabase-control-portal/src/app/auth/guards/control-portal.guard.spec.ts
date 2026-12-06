import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { ControlPortalSelectionService } from '../../services/control-portal-selection.service';
import { controlPortalGuard } from './control-portal.guard';
import { ControlAuthService } from '../services/control-auth.service';

describe('controlPortalGuard', () => {
   it('redirects portal-scoped pages to portal management when none exists', () => {
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: ControlPortalSelectionService,
               useValue: { selectedPortalName: signal('') }
            },
            {
               provide: ControlAuthService,
               useValue: {
                  profile: signal({
                     permissions: ['pages.read', 'admin.manage'],
                     mustChangePassword: false
                  })
               }
            }
         ]
      });

      const result = TestBed.runInInjectionContext(() =>
         controlPortalGuard({} as never, {} as never)
      );

      expect(result).toEqual(
         TestBed.inject(Router).parseUrl('/services/portals')
      );
   });

   it('redirects viewer to an accessible page when no portal is selected', () => {
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: ControlPortalSelectionService,
               useValue: { selectedPortalName: signal('') }
            },
            {
               provide: ControlAuthService,
               useValue: {
                  profile: signal({
                     permissions: ['pages.read'],
                     mustChangePassword: false
                  })
               }
            }
         ]
      });

      const result = TestBed.runInInjectionContext(() =>
         controlPortalGuard({} as never, {} as never)
      );

      expect(result).toEqual(TestBed.inject(Router).parseUrl('/services/docs'));
   });

   it('allows portal-scoped pages after a portal is selected', () => {
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: ControlPortalSelectionService,
               useValue: { selectedPortalName: signal('metabank') }
            },
            {
               provide: ControlAuthService,
               useValue: {
                  profile: signal({
                     permissions: ['pages.read'],
                     mustChangePassword: false
                  })
               }
            }
         ]
      });

      const result = TestBed.runInInjectionContext(() =>
         controlPortalGuard({} as never, {} as never)
      );

      expect(result).toBe(true);
   });
});
