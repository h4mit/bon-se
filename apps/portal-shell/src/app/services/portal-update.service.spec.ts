import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PortalUpdateService } from './portal-update.service';

describe('PortalUpdateService', () => {
   it('checks for a new service worker version once', () => {
      const versionUpdates = new Subject<VersionEvent>();
      const checkForUpdate = vi.fn().mockResolvedValue(false);

      TestBed.configureTestingModule({
         providers: [
            {
               provide: SwUpdate,
               useValue: {
                  isEnabled: true,
                  versionUpdates,
                  checkForUpdate,
                  activateUpdate: vi.fn()
               }
            }
         ]
      });

      const service = TestBed.inject(PortalUpdateService);
      service.start();
      service.start();

      expect(checkForUpdate).toHaveBeenCalledTimes(1);
   });

   it('does nothing when the service worker is disabled', () => {
      const checkForUpdate = vi.fn();
      TestBed.configureTestingModule({
         providers: [
            {
               provide: SwUpdate,
               useValue: {
                  isEnabled: false,
                  versionUpdates: new Subject<VersionEvent>(),
                  checkForUpdate
               }
            }
         ]
      });

      TestBed.inject(PortalUpdateService).start();

      expect(checkForUpdate).not.toHaveBeenCalled();
   });
});
