import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import {
   WIDGET_STORAGE_KEYS,
   WIDGET_STORAGE_MAX_VALUE_BYTES
} from '@metabase-workspace/meta/widget-contracts';
import { PortalAuthService } from '../../portal-auth/services/portal-auth.service';
import { PortalWidgetStorageNativeAdapter } from './portal-widget-storage-native.adapter';
import {
   PortalWidgetStorageError,
   PortalWidgetStorageService
} from './portal-widget-storage.service';

describe('PortalWidgetStorageService', () => {
   const profile = signal<{ phone: string } | null>({ phone: '09120000000' });
   const native = {
      isAvailable: jest.fn().mockReturnValue(true),
      get: jest.fn().mockResolvedValue({ value: 'stored-state' }),
      set: jest.fn().mockResolvedValue({ success: true }),
      remove: jest.fn().mockResolvedValue({ success: true })
   };

   beforeEach(() => {
      profile.set({ phone: '09120000000' });
      jest.clearAllMocks();
      native.isAvailable.mockReturnValue(true);
      native.get.mockResolvedValue({ value: 'stored-state' });
      native.set.mockResolvedValue({ success: true });
      native.remove.mockResolvedValue({ success: true });
      TestBed.configureTestingModule({
         providers: [
            PortalWidgetStorageService,
            { provide: PortalAuthService, useValue: { profile } },
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ tenantId: 'metabank' }) }
            },
            { provide: PortalWidgetStorageNativeAdapter, useValue: native }
         ]
      });
   });

   it('stores opaque state under a host-derived user scope', async () => {
      const service = TestBed.inject(PortalWidgetStorageService);
      await expect(
         service.set(
            'widget-loan-0.5.3',
            WIDGET_STORAGE_KEYS.digitalSign,
            'opaque-state'
         )
      ).resolves.toEqual({ success: true });
      expect(native.set).toHaveBeenCalledWith(
         'metabank:09120000000',
         WIDGET_STORAGE_KEYS.digitalSign,
         'opaque-state'
      );
   });

   it('rejects unknown widgets and unknown keys before native storage', async () => {
      const service = TestBed.inject(PortalWidgetStorageService);
      await expect(
         service.get('widget-contract-1.0.0', WIDGET_STORAGE_KEYS.digitalSign)
      ).rejects.toEqual(
         new PortalWidgetStorageError('widget_storage_source_forbidden')
      );
      await expect(
         service.get('widget-loan-0.5.3', 'arbitrary_key')
      ).rejects.toEqual(
         new PortalWidgetStorageError('widget_storage_source_forbidden')
      );
      expect(native.get).not.toHaveBeenCalled();
   });

   it('requires a verified session and a native plugin', async () => {
      const service = TestBed.inject(PortalWidgetStorageService);
      profile.set(null);
      TestBed.tick();
      await expect(
         service.get('widget-loan-0.5.3', WIDGET_STORAGE_KEYS.digitalSign)
      ).rejects.toEqual(
         new PortalWidgetStorageError('widget_storage_session_required')
      );

      profile.set({ phone: '09120000000' });
      native.isAvailable.mockReturnValue(false);
      TestBed.tick();
      await expect(
         service.get('widget-loan-0.5.3', WIDGET_STORAGE_KEYS.digitalSign)
      ).rejects.toEqual(
         new PortalWidgetStorageError('widget_storage_host_unavailable')
      );
   });

   it('rejects values above the bridge limit without writing', async () => {
      const service = TestBed.inject(PortalWidgetStorageService);
      const oversized = 'x'.repeat(WIDGET_STORAGE_MAX_VALUE_BYTES + 1);
      await expect(
         service.set(
            'widget-loan-0.5.3',
            WIDGET_STORAGE_KEYS.digitalSign,
            oversized
         )
      ).rejects.toEqual(
         new PortalWidgetStorageError('widget_storage_value_too_large')
      );
      expect(native.set).not.toHaveBeenCalled();
   });

   it('rejects malformed native responses', async () => {
      const service = TestBed.inject(PortalWidgetStorageService);
      native.get.mockResolvedValue({ value: 12 as unknown as string });
      await expect(
         service.get('widget-loan-0.5.3', WIDGET_STORAGE_KEYS.digitalSign)
      ).rejects.toEqual(
         new PortalWidgetStorageError('widget_storage_invalid_response')
      );

      native.set.mockResolvedValue({ success: false });
      await expect(
         service.set(
            'widget-loan-0.5.3',
            WIDGET_STORAGE_KEYS.digitalSign,
            'state'
         )
      ).rejects.toEqual(
         new PortalWidgetStorageError('widget_storage_invalid_response')
      );
   });

   it('maps native I/O failures without exposing their details', async () => {
      const service = TestBed.inject(PortalWidgetStorageService);
      native.get.mockRejectedValue(new Error('raw keychain detail'));
      await expect(
         service.get('widget-loan-0.5.3', WIDGET_STORAGE_KEYS.digitalSign)
      ).rejects.toEqual(new PortalWidgetStorageError('widget_storage_failed'));
   });

   it('clears only keys owned by the calling widget', async () => {
      const service = TestBed.inject(PortalWidgetStorageService);
      await expect(service.clear('widget-loan-0.5.3')).resolves.toEqual({
         success: true
      });
      expect(native.remove.mock.calls).toEqual([
         ['metabank:09120000000', WIDGET_STORAGE_KEYS.digitalSign],
         ['metabank:09120000000', WIDGET_STORAGE_KEYS.promissoryNotes]
      ]);
   });

   it('does not destroy stored state when the session temporarily disappears', () => {
      TestBed.inject(PortalWidgetStorageService);
      TestBed.tick();
      profile.set(null);
      TestBed.tick();
      expect(native.remove).not.toHaveBeenCalled();
   });
});
