import { TestBed } from '@angular/core/testing';
import {
   ActivatedRouteSnapshot,
   Router,
   RouterStateSnapshot
} from '@angular/router';
import { ControlAuthService } from '../services/control-auth.service';
import { controlSetupPendingGuard } from './control-auth.guard';

describe('the login route after a page reload', () => {
   it.each([
      [true, true, true, false, '/change-password'],
      [true, true, false, false, true],
      [true, false, true, false, true],
      [false, false, false, true, '/setup'],
      [false, false, false, false, true]
   ] as const)(
      'handles cached=%s session=%s required=%s setup=%s',
      async (cached, valid, required, setup, destination) => {
         let mustChangePassword: boolean = cached;
         const auth = {
            profile: () => ({ mustChangePassword }),
            ensureSession: vi.fn(async () => {
               mustChangePassword = required;
               return valid;
            }),
            setupAvailable: vi.fn(async () => setup)
         };
         TestBed.configureTestingModule({
            providers: [
               { provide: ControlAuthService, useValue: auth },
               { provide: Router, useValue: { parseUrl: (url: string) => url } }
            ]
         });
         const result = await TestBed.runInInjectionContext(() =>
            controlSetupPendingGuard(
               {} as ActivatedRouteSnapshot,
               {} as RouterStateSnapshot
            )
         );
         expect(result).toBe(destination);
         expect(auth.ensureSession).toHaveBeenCalledTimes(cached ? 1 : 0);
      }
   );
});
