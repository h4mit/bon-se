import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
   AppSettingsService,
   LocalizationService,
   type RuntimeConfig
} from '@bon3/core';
import { provideWidgetI18nBridge } from './widget-i18n-bridge';

const config: RuntimeConfig = {
   tenantId: 'review-portal',
   locale: 'fa',
   theme: 'default',
   settings: {
      currencyBase: 'irr',
      fontScale: 'md',
      fontFamily: 'yekan-bakh'
   },
   features: {}
};

describe('widget i18n bridge bootstrap', () => {
   beforeEach(() => {
      localStorage.clear();
      delete window.Bon3Widgets;
      TestBed.configureTestingModule({
         providers: [
            provideWidgetI18nBridge(),
            {
               provide: LocalizationService,
               useValue: { getAllMessages: () => ({ greeting: 'سلام' }) }
            }
         ]
      });
   });

   afterEach(() => {
      delete window.Bon3Widgets;
   });

   it('waits for settings hydration and follows subsequent locale changes', async () => {
      const app = TestBed.inject(ApplicationRef);
      const settings = TestBed.inject(AppSettingsService);

      await app.whenStable();
      expect(settings.hydrated()).toBe(false);
      expect(window.Bon3Widgets).toBeUndefined();
      expect(() => settings.settings()).toThrow('not hydrated');

      settings.hydrate(config);
      await app.whenStable();
      expect(window.Bon3Widgets).toEqual({
         i18n: { greeting: 'سلام' },
         locale: 'fa'
      });

      settings.hydrate({ ...config, locale: 'en' });
      await app.whenStable();
      expect(window.Bon3Widgets?.locale).toBe('en');
   });
});
