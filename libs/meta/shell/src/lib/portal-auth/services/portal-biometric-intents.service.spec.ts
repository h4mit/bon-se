import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { IntentBus, type IntentHandler } from '@metabase-workspace/meta/core';
import { WIDGET_BIOMETRIC_ACTIONS } from '@metabase-workspace/meta/widget-contracts';
import { PortalBiometricIntents } from './portal-biometric-intents.service';
import {
   PortalBiometricError,
   PortalBiometricService
} from './portal-biometric.service';

describe('PortalBiometricIntents', () => {
   const handlers: IntentHandler[] = [];
   const removers: jest.Mock[] = [];
   const biometric = {
      status: jest.fn().mockResolvedValue({ available: true }),
      enable: jest.fn().mockResolvedValue({ enabled: true }),
      login: jest.fn().mockResolvedValue({ status: 'otp_required' }),
      forget: jest.fn().mockResolvedValue({ forgotten: true })
   };
   const intentBus = {
      register: jest.fn((handler: IntentHandler) => {
         handlers.push(handler);
         const remove = jest.fn();
         removers.push(remove);
         return remove;
      })
   };

   beforeEach(() => {
      handlers.length = 0;
      removers.length = 0;
      jest.clearAllMocks();
      TestBed.configureTestingModule({
         providers: [
            PortalBiometricIntents,
            { provide: IntentBus, useValue: intentBus },
            { provide: PortalBiometricService, useValue: biometric }
         ]
      });
   });

   it('accepts requests only from the active authentication widget', async () => {
      const service = TestBed.inject(PortalBiometricIntents);
      service.start(signal('portal-auth-widget'));
      const handler = handlers.find(
         candidate => candidate.action === WIDGET_BIOMETRIC_ACTIONS.enable
      );

      await expect(
         handler?.handle(
            { username: 'portal-user', password: 'StrongPass123!' },
            { sourceServiceId: 'portal-auth-widget' }
         )
      ).resolves.toEqual({ enabled: true });
      expect(biometric.enable).toHaveBeenCalledWith({
         username: 'portal-user',
         password: 'StrongPass123!'
      });
   });

   it('rejects requests from another content widget', () => {
      const service = TestBed.inject(PortalBiometricIntents);
      service.start(signal('portal-auth-widget'));
      const handler = handlers.find(
         candidate => candidate.action === WIDGET_BIOMETRIC_ACTIONS.forget
      );

      expect(() =>
         handler?.handle(undefined, { sourceServiceId: 'profile-widget' })
      ).toThrow(new PortalBiometricError('biometric_source_forbidden'));
      expect(biometric.forget).not.toHaveBeenCalled();
   });

   it('unregisters every handler when the authentication widget is destroyed', () => {
      const service = TestBed.inject(PortalBiometricIntents);
      service.start(signal('portal-auth-widget'));

      TestBed.resetTestingModule();

      expect(removers).toHaveLength(4);
      for (const remove of removers) expect(remove).toHaveBeenCalledTimes(1);
   });
});
