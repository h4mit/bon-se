import { isRemoteWidget } from './types/registration';
import type {
   InstalledWidgetRegistration,
   RemoteWidgetRegistration
} from './types/registration';
import type { WidgetLoadState } from './types/events.types';
import type { WidgetReleaseManifest } from './types/manifest.types';
import { WIDGET_THEME_ACTIONS } from './constants/theme';
import {
   WIDGET_BIOMETRIC_ACTIONS,
   WIDGET_BIOMETRIC_SETTINGS_ACTIONS
} from './constants/biometric';
import {
   WIDGET_STORAGE_ACTIONS,
   WIDGET_STORAGE_KEYS
} from './constants/storage';
import {
   canUseWidgetStorage,
   widgetStorageManagedKeys
} from './policy/storage.policy';

describe('widget-contracts', () => {
   describe('isRemoteWidget()', () => {
      it('returns true for a remote registration', () => {
         const reg: RemoteWidgetRegistration = {
            widgetId: 'widget.loan-overview',
            elementTag: 'mbw-loan-overview',
            scriptUrl: 'https://cdn.example.com/widgets/loan-overview/index.js'
         };
         expect(isRemoteWidget(reg)).toBe(true);
      });

      it('returns false for an installed registration', () => {
         const reg: InstalledWidgetRegistration = {
            widgetId: 'widget.account-summary',
            elementTag: 'mbw-account-summary'
         };
         expect(isRemoteWidget(reg)).toBe(false);
      });
   });

   describe('WidgetLoadState', () => {
      it('accepts valid state values', () => {
         const states: WidgetLoadState[] = [
            'idle',
            'loading',
            'loaded',
            'error'
         ];
         expect(states).toHaveLength(4);
      });
   });

   describe('WidgetReleaseManifest', () => {
      it('supports a minimal remote widget release manifest', () => {
         const manifest: WidgetReleaseManifest = {
            schemaVersion: 1,
            widgetId: 'widget.loan-overview',
            version: '1.2.0',
            elementTag: 'mbw-loan-overview',
            entry: 'index.js',
            displayName: 'Loan Overview'
         };

         expect(manifest.entry).toBe('index.js');
      });

      it('supports localized entry scripts without adding federation metadata', () => {
         const manifest: WidgetReleaseManifest = {
            schemaVersion: 1,
            widgetId: 'widget.mobile-topup',
            version: '1.0.0',
            elementTag: 'mbw-mobile-topup',
            entry: 'fa/index.js',
            locales: {
               fa: 'fa/index.js',
               en: 'en/index.js'
            },
            integrity: {
               fa: 'sha256-fa',
               en: 'sha256-en'
            }
         };

         expect(manifest.locales?.en).toBe('en/index.js');
      });
   });

   describe('theme intents', () => {
      it('exposes the stable portal theme action name', () => {
         expect(WIDGET_THEME_ACTIONS.set).toBe('portal.theme.set');
      });

      it('exposes the stable theme mode action name', () => {
         expect(WIDGET_THEME_ACTIONS.setMode).toBe('portal.theme-mode.set');
      });
   });

   describe('biometric intents', () => {
      it('exposes versioned authentication action names', () => {
         expect(WIDGET_BIOMETRIC_ACTIONS).toEqual({
            status: 'portal.auth.biometric.status.v1',
            enable: 'portal.auth.biometric.enable.v1',
            login: 'portal.auth.biometric.login.v1',
            forget: 'portal.auth.biometric.forget.v1'
         });
      });

      it('exposes settings actions without a content-widget login action', () => {
         expect(WIDGET_BIOMETRIC_SETTINGS_ACTIONS).toEqual({
            status: 'portal.content.biometric.status.v1',
            enable: 'portal.content.biometric.enable.v1',
            forget: 'portal.content.biometric.forget.v1'
         });
         expect(WIDGET_BIOMETRIC_SETTINGS_ACTIONS).not.toHaveProperty('login');
      });
   });

   describe('widget secure-storage intents', () => {
      it('exposes stable action names', () => {
         expect(WIDGET_STORAGE_ACTIONS).toEqual({
            get: 'device.storage.get',
            set: 'device.storage.set',
            remove: 'device.storage.remove',
            clear: 'device.storage.clear'
         });
      });

      it.each(['widget-loan-0.5.3', 'widget-digital-sign-1.0.0-rc.1'])(
         'allows an owner release to manage digital-sign state: %s',
         source => {
            for (const action of [
               WIDGET_STORAGE_ACTIONS.get,
               WIDGET_STORAGE_ACTIONS.set,
               WIDGET_STORAGE_ACTIONS.remove
            ]) {
               expect(
                  canUseWidgetStorage(
                     source,
                     action,
                     WIDGET_STORAGE_KEYS.digitalSign
                  )
               ).toBe(true);
            }
         }
      );

      it('keeps promissory-note state owned by Loan', () => {
         expect(widgetStorageManagedKeys('widget-loan-0.5.3')).toEqual([
            WIDGET_STORAGE_KEYS.digitalSign,
            WIDGET_STORAGE_KEYS.promissoryNotes
         ]);
         expect(
            canUseWidgetStorage(
               'widget-digital-sign-1.0.0',
               WIDGET_STORAGE_ACTIONS.get,
               WIDGET_STORAGE_KEYS.promissoryNotes
            )
         ).toBe(false);
      });

      it.each([
         '',
         'widget-loan',
         'widget-loan-1.0',
         'prefix-widget-loan-1.0.0',
         'widget-contract-1.0.0'
      ])('rejects malformed and unapproved releases: %s', source => {
         expect(
            canUseWidgetStorage(
               source,
               WIDGET_STORAGE_ACTIONS.get,
               WIDGET_STORAGE_KEYS.digitalSign
            )
         ).toBe(false);
      });
   });
});
