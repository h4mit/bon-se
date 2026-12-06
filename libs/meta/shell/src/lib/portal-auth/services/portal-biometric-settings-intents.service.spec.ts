import { TestBed } from '@angular/core/testing';
import { IntentBus, type IntentHandler } from '@metabase-workspace/meta/core';
import { WIDGET_BIOMETRIC_SETTINGS_ACTIONS } from '@metabase-workspace/meta/widget-contracts';
import { PortalBiometricSettingsIntents } from './portal-biometric-settings-intents.service';
import {
   PortalBiometricError,
   PortalBiometricService
} from './portal-biometric.service';

describe('PortalBiometricSettingsIntents', () => {
   const handlers: IntentHandler[] = [];
   const removers: jest.Mock[] = [];
   const biometric = {
      status: jest.fn().mockResolvedValue({ available: true }),
      enable: jest.fn().mockResolvedValue({ enabled: true }),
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
            PortalBiometricSettingsIntents,
            { provide: IntentBus, useValue: intentBus },
            { provide: PortalBiometricService, useValue: biometric }
         ]
      });
   });

   it('allows the versioned profile widget to manage biometric settings', async () => {
      TestBed.inject(PortalBiometricSettingsIntents).start();
      const handler = handlers.find(
         candidate =>
            candidate.action === WIDGET_BIOMETRIC_SETTINGS_ACTIONS.enable
      );
      const credentials = {
         username: 'portal-user',
         password: 'StrongPass123!'
      };

      await expect(
         handler?.handle(credentials, {
            sourceServiceId: 'widget-profile-0.1.19'
         })
      ).resolves.toEqual({ enabled: true });
      expect(biometric.enable).toHaveBeenCalledWith(credentials);
   });

   it.each([
      undefined,
      'widget-profile',
      'widget-profile-unversioned',
      'another-content-widget-1.0.0',
      'portal-auth-widget-1.0.0'
   ])('rejects an unapproved source id: %s', sourceServiceId => {
      TestBed.inject(PortalBiometricSettingsIntents).start();
      const handler = handlers.find(
         candidate =>
            candidate.action === WIDGET_BIOMETRIC_SETTINGS_ACTIONS.forget
      );

      expect(() => handler?.handle(undefined, { sourceServiceId })).toThrow(
         new PortalBiometricError('biometric_source_forbidden')
      );
      expect(biometric.forget).not.toHaveBeenCalled();
   });

   it('registers no login action and removes every settings handler', () => {
      TestBed.inject(PortalBiometricSettingsIntents).start();

      expect(handlers.map(handler => handler.action)).toEqual([
         WIDGET_BIOMETRIC_SETTINGS_ACTIONS.status,
         WIDGET_BIOMETRIC_SETTINGS_ACTIONS.enable,
         WIDGET_BIOMETRIC_SETTINGS_ACTIONS.forget
      ]);

      TestBed.resetTestingModule();

      expect(removers).toHaveLength(3);
      for (const remove of removers) expect(remove).toHaveBeenCalledTimes(1);
   });
});
