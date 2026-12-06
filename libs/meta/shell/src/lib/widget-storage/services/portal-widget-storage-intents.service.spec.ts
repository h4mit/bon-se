import { TestBed } from '@angular/core/testing';
import { IntentBus, type IntentHandler } from '@metabase-workspace/meta/core';
import {
   WIDGET_STORAGE_ACTIONS,
   WIDGET_STORAGE_KEYS
} from '@metabase-workspace/meta/widget-contracts';
import { PortalWidgetStorageIntents } from './portal-widget-storage-intents.service';
import {
   PortalWidgetStorageError,
   PortalWidgetStorageService
} from './portal-widget-storage.service';

describe('PortalWidgetStorageIntents', () => {
   const handlers: IntentHandler[] = [];
   const removers: jest.Mock[] = [];
   const storage = {
      get: jest.fn().mockResolvedValue({ value: null }),
      set: jest.fn().mockResolvedValue({ success: true }),
      remove: jest.fn().mockResolvedValue({ success: true }),
      clear: jest.fn().mockResolvedValue({ success: true })
   };
   const intentBus = {
      register: jest.fn((registeredHandler: IntentHandler) => {
         handlers.push(registeredHandler);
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
            PortalWidgetStorageIntents,
            { provide: IntentBus, useValue: intentBus },
            { provide: PortalWidgetStorageService, useValue: storage }
         ]
      });
      TestBed.inject(PortalWidgetStorageIntents).start();
   });

   it('registers the four storage actions and forwards the host-owned source', async () => {
      expect(handlers.map(handler => handler.action)).toEqual(
         Object.values(WIDGET_STORAGE_ACTIONS)
      );
      const set = findHandler(WIDGET_STORAGE_ACTIONS.set);
      await expect(
         set.handle(
            { key: WIDGET_STORAGE_KEYS.digitalSign, value: 'opaque-state' },
            { sourceServiceId: 'widget-loan-0.5.3' }
         )
      ).resolves.toEqual({ success: true });
      expect(storage.set).toHaveBeenCalledWith(
         'widget-loan-0.5.3',
         WIDGET_STORAGE_KEYS.digitalSign,
         'opaque-state'
      );
   });

   it.each([
      undefined,
      null,
      {},
      { key: WIDGET_STORAGE_KEYS.digitalSign, extra: true },
      { key: 12 }
   ])('rejects malformed get payload: %p', payload => {
      expect(() =>
         findHandler(WIDGET_STORAGE_ACTIONS.get).handle(payload, {
            sourceServiceId: 'widget-loan-0.5.3'
         })
      ).toThrow(new PortalWidgetStorageError('widget_storage_invalid_request'));
      expect(storage.get).not.toHaveBeenCalled();
   });

   it.each([
      { key: WIDGET_STORAGE_KEYS.digitalSign },
      { key: WIDGET_STORAGE_KEYS.digitalSign, value: 12 },
      {
         key: WIDGET_STORAGE_KEYS.digitalSign,
         value: 'state',
         scope: 'widget-supplied'
      }
   ])('rejects malformed set payload: %p', payload => {
      expect(() =>
         findHandler(WIDGET_STORAGE_ACTIONS.set).handle(payload, {
            sourceServiceId: 'widget-loan-0.5.3'
         })
      ).toThrow(new PortalWidgetStorageError('widget_storage_invalid_request'));
      expect(storage.set).not.toHaveBeenCalled();
   });

   it('rejects fields on the clear payload', () => {
      expect(() =>
         findHandler(WIDGET_STORAGE_ACTIONS.clear).handle(
            { key: WIDGET_STORAGE_KEYS.digitalSign },
            { sourceServiceId: 'widget-loan-0.5.3' }
         )
      ).toThrow(new PortalWidgetStorageError('widget_storage_invalid_request'));
      expect(storage.clear).not.toHaveBeenCalled();
   });

   it('rejects a missing source identity', () => {
      expect(() =>
         findHandler(WIDGET_STORAGE_ACTIONS.remove).handle(
            { key: WIDGET_STORAGE_KEYS.digitalSign },
            {}
         )
      ).toThrow(
         new PortalWidgetStorageError('widget_storage_source_forbidden')
      );
   });

   it('removes every handler on destroy', () => {
      TestBed.resetTestingModule();
      expect(removers).toHaveLength(4);
      for (const remove of removers) expect(remove).toHaveBeenCalledTimes(1);
   });

   function findHandler(action: string): IntentHandler {
      const result = handlers.find(candidate => candidate.action === action);
      if (!result) throw new Error(`Missing handler: ${action}`);
      return result;
   }
});
