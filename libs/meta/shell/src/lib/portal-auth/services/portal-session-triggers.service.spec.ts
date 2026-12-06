import { TestBed } from '@angular/core/testing';
import { IntentBus } from '@metabase-workspace/meta/core';
import { WIDGET_HOST_INTENTS } from '@metabase-workspace/meta/widget-contracts';
import { PortalAuthService } from './portal-auth.service';
import { PortalSessionTriggers } from './portal-session-triggers.service';

describe('PortalSessionTriggers', () => {
   let auth: { refreshSession: jest.Mock; syncSession: jest.Mock };
   let cookieStore: EventTarget;
   let register: jest.Mock;
   let visibility: DocumentVisibilityState;

   beforeEach(() => {
      auth = {
         refreshSession: jest.fn().mockResolvedValue(true),
         syncSession: jest.fn().mockResolvedValue(undefined)
      };
      cookieStore = new EventTarget();
      Object.defineProperty(globalThis, 'cookieStore', {
         configurable: true,
         value: cookieStore
      });
      register = jest.fn(() => () => undefined);
      visibility = 'visible';
      Object.defineProperty(document, 'visibilityState', {
         configurable: true,
         get: () => visibility
      });
      TestBed.configureTestingModule({
         providers: [
            { provide: PortalAuthService, useValue: auth },
            { provide: IntentBus, useValue: { register } }
         ]
      });
      TestBed.inject(PortalSessionTriggers);
   });

   afterEach(() => {
      delete (globalThis as { cookieStore?: EventTarget }).cookieStore;
      document.cookie = 'mb_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
   });

   it('reloads the session when a widget reports a change', async () => {
      const handler = register.mock.calls[0][0];
      expect(handler.action).toBe(WIDGET_HOST_INTENTS.sessionChanged);

      await expect(handler.handle()).resolves.toEqual({ signedIn: true });
      expect(auth.refreshSession).toHaveBeenCalledTimes(1);
   });

   it('reloads a signed-in session when the portal becomes visible', () => {
      document.cookie = 'mb_csrf=marker';
      document.dispatchEvent(new Event('visibilitychange'));

      expect(auth.refreshSession).toHaveBeenCalledTimes(1);
   });

   it('ignores hidden tabs and anonymous visitors', () => {
      visibility = 'hidden';
      document.cookie = 'mb_csrf=marker';
      document.dispatchEvent(new Event('visibilitychange'));
      visibility = 'visible';
      document.cookie = 'mb_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      document.dispatchEvent(new Event('visibilitychange'));

      expect(auth.refreshSession).not.toHaveBeenCalled();
   });

   it('re-syncs when the BFF reissues the session cookies', () => {
      const change = (name: string) =>
         Object.assign(new Event('change'), { changed: [{ name }] });

      cookieStore.dispatchEvent(change('theme'));
      expect(auth.syncSession).not.toHaveBeenCalled();

      cookieStore.dispatchEvent(change('mb_viewer'));
      expect(auth.syncSession).toHaveBeenCalledTimes(1);
   });
});
