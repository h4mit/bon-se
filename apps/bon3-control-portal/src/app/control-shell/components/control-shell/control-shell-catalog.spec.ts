import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
   AdminControlService,
   type AdminPortalItem
} from '@bon3/control-client';
import { LocalizationService } from '@bon3/core';
import { Subject } from 'rxjs';
import { ControlAuthService } from '../../../auth/services/control-auth.service';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import { ControlShell } from './control-shell';

describe('ControlShell portal catalog', () => {
   it.each(['success', 'failure'])(
      'keeps a newer catalog after a late initial %s',
      async result => {
         const initial = new Subject<AdminPortalItem[]>();
         TestBed.configureTestingModule({
            providers: [
               {
                  provide: AdminControlService,
                  useValue: { listPortals: () => initial }
               },
               { provide: ControlAuthService, useValue: {} },
               { provide: LocalizationService, useValue: {} },
               { provide: Router, useValue: { url: '/services/portals' } }
            ]
         });
         const selection = TestBed.inject(ControlPortalSelectionService);
         const shell = TestBed.runInInjectionContext(() => new ControlShell());
         const updated = [
            { portalName: 'partner', status: 'active' }
         ] as AdminPortalItem[];
         selection.setPortals(updated);
         selection.select('partner');
         if (result === 'failure') initial.error(new Error('Unavailable'));
         else initial.next([]);
         await vi.waitFor(() => expect(shell.portalLoading()).toBe(false));
         expect(selection.portals()).toBe(updated);
         expect(selection.selectedPortalName()).toBe('partner');
         expect(shell.portalLoadFailed()).toBe(false);
      }
   );
});
