import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { RuntimeConfig } from '../../runtime/types/runtime-config.types';
import { THEME_MODE_ENABLED } from '../tokens/theme-mode-enabled.token';
import { AppSettingsService } from './app-settings.service';

/** A deployment's runtime configuration, as /config/runtime-config.json. */
const runtimeConfig: RuntimeConfig = {
   tenantId: 'metabank',
   locale: 'fa',
   theme: 'default',
   settings: { currencyBase: 'irr', fontScale: 'md', fontFamily: 'yekan-bakh' },
   features: { dashboard: { enabled: true } }
};

describe('AppSettingsService', () => {
   beforeEach(() => {
      localStorage.clear();
      TestBed.configureTestingModule({});
   });

   afterEach(() => {
      document.documentElement.removeAttribute('style');
   });

   it('ignores obsolete fonts and malformed stored preferences', () => {
      localStorage.setItem(
         'neobank.app-settings.metabank',
         JSON.stringify({
            fontFamily: 'vazirmatn',
            fontScale: 'huge',
            currencyBase: 'usd'
         })
      );
      const service = TestBed.inject(AppSettingsService);
      service.hydrate(runtimeConfig);
      expect(service.settings().fontFamily).toBe('yekan-bakh');
      expect(service.settings().fontScale).toBe('md');
      expect(service.settings().currencyBase).toBe('irr');
   });

   it('preserves valid stored preferences', () => {
      localStorage.setItem(
         'neobank.app-settings.metabank',
         JSON.stringify({
            fontFamily: 'system',
            fontScale: 'lg',
            currencyBase: 'toman'
         })
      );
      const service = TestBed.inject(AppSettingsService);
      service.hydrate(runtimeConfig);
      expect(service.settings().fontFamily).toBe('system');
      expect(service.settings().fontScale).toBe('lg');
      expect(service.settings().currencyBase).toBe('toman');
   });

   it('requires hydration before exposing settings', () => {
      expect(() => TestBed.inject(AppSettingsService).settings()).toThrow(
         'Application settings are not hydrated yet'
      );
   });

   it('keeps typography settings authoritative over branding tokens', async () => {
      const service = TestBed.inject(AppSettingsService);

      service.hydrate({
         ...runtimeConfig,
         branding: {
            themeTokens: {
               '--app-font-family': 'serif',
               '--app-font-scale': '2'
            }
         }
      });
      await TestBed.inject(ApplicationRef).whenStable();

      expect(
         document.documentElement.style.getPropertyValue('--app-font-family')
      ).toBe(
         '"Yekan Bakh FaNum", Inter, system-ui, -apple-system, "Segoe UI", sans-serif'
      );
      expect(
         document.documentElement.style.getPropertyValue('--app-font-scale')
      ).toBe('1');
   });

   it('applies the Teyf field height contract from the active theme', async () => {
      const service = TestBed.inject(AppSettingsService);

      service.hydrate(runtimeConfig);
      await TestBed.inject(ApplicationRef).whenStable();

      expect(
         document.documentElement.style.getPropertyValue(
            '--teyf-field-height-small'
         )
      ).toBe('2.75rem');
      expect(
         document.documentElement.style.getPropertyValue(
            '--teyf-field-height-medium'
         )
      ).toBe('3.5rem');
      expect(
         document.documentElement.style.getPropertyValue(
            '--teyf-field-height-large'
         )
      ).toBe('4rem');
   });

   it('replaces every inline color token when switching themes', async () => {
      const service = TestBed.inject(AppSettingsService);

      service.hydrate({
         ...runtimeConfig,
         branding: {
            defaultTheme: 'light',
            themes: [
               {
                  name: 'light',
                  tokens: {
                     '--color-primary-500': '#111111',
                     '--color-success-500': '#222222'
                  }
               },
               {
                  name: 'dark',
                  tokens: { '--color-primary': '#333333' }
               }
            ]
         }
      });
      await TestBed.inject(ApplicationRef).whenStable();

      expect(
         document.documentElement.style.getPropertyValue(
            '--teyf-color-success-500'
         )
      ).toBe('#222222');

      service.setTheme('dark');
      await TestBed.inject(ApplicationRef).whenStable();

      expect(
         document.documentElement.style.getPropertyValue('--color-primary-500')
      ).toBe('');
      expect(
         document.documentElement.style.getPropertyValue(
            '--teyf-color-success-500'
         )
      ).toBe('');
      expect(
         document.documentElement.style.getPropertyValue('--color-primary')
      ).toBe('#333333');
   });

   describe('theme mode', () => {
      beforeEach(() => {
         TestBed.overrideProvider(THEME_MODE_ENABLED, { useValue: true });
      });

      it('follows the device by default and keeps the palette separate', async () => {
         const service = TestBed.inject(AppSettingsService);
         service.hydrate(runtimeConfig);
         await TestBed.inject(ApplicationRef).whenStable();

         const root = document.documentElement;
         expect(service.settings().themeMode).toBe('system');
         expect(root.getAttribute('data-palette')).toBe('default');
         expect(root.getAttribute('data-theme')).toBe(
            service.resolvedThemeMode()
         );
      });

      it('paints dark page colours without replacing the palette', async () => {
         const service = TestBed.inject(AppSettingsService);
         service.hydrate({
            ...runtimeConfig,
            branding: {
               defaultTheme: 'default',
               themes: [
                  {
                     name: 'default',
                     tokens: {
                        '--color-secondary-300': '#123456',
                        '--color-surface': '#ffffff'
                     }
                  }
               ]
            }
         });
         service.setThemeMode('dark');
         await TestBed.inject(ApplicationRef).whenStable();

         const root = document.documentElement;
         expect(root.getAttribute('data-theme')).toBe('dark');
         expect(root.style.colorScheme).toBe('dark');
         expect(root.style.getPropertyValue('--color-surface')).toBe('#151d26');
         expect(root.style.getPropertyValue('--color-secondary-300')).toBe(
            '#123456'
         );

         service.setThemeMode('light');
         await TestBed.inject(ApplicationRef).whenStable();

         expect(root.getAttribute('data-theme')).toBe('light');
         expect(root.style.getPropertyValue('--color-surface')).toBe('#ffffff');
      });

      it('paints light on hosts without theme mode', async () => {
         TestBed.overrideProvider(THEME_MODE_ENABLED, { useValue: false });
         const service = TestBed.inject(AppSettingsService);
         service.hydrate(runtimeConfig);
         service.setThemeMode('dark');
         await TestBed.inject(ApplicationRef).whenStable();

         expect(service.resolvedThemeMode()).toBe('light');
         expect(document.documentElement.getAttribute('data-theme')).toBe(
            'light'
         );
      });

      it('restores a valid stored mode and ignores a malformed one', () => {
         localStorage.setItem(
            'neobank.app-settings.metabank',
            JSON.stringify({ themeMode: 'dark' })
         );
         const service = TestBed.inject(AppSettingsService);
         service.hydrate(runtimeConfig);
         expect(service.settings().themeMode).toBe('dark');

         localStorage.setItem(
            'neobank.app-settings.metabank',
            JSON.stringify({ themeMode: 'sepia' })
         );
         service.hydrate(runtimeConfig);
         expect(service.settings().themeMode).toBe('system');
      });
   });
});
