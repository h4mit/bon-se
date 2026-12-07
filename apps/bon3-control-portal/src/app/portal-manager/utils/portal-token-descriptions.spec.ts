import { TestBed } from '@angular/core/testing';
import {
   CONTROL_LOCALIZATION_MESSAGES,
   LOCALIZATION_MESSAGES,
   LocalizationService,
   RuntimeConfigService
} from '@bon3/core';
import { DEFAULT_THEME_TOKENS } from './portal-brandbook';
import { describeThemeToken } from './portal-token-descriptions';

describe('describeThemeToken', () => {
   let locale: 'fa' | 'en';
   let i18n: LocalizationService;

   beforeEach(() => {
      locale = 'fa';
      TestBed.configureTestingModule({
         providers: [
            {
               provide: LOCALIZATION_MESSAGES,
               useValue: CONTROL_LOCALIZATION_MESSAGES
            },
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale }) }
            }
         ]
      });
      i18n = TestBed.inject(LocalizationService);
   });

   it.each(['fa', 'en'] as const)(
      'describes every default palette token in %s',
      language => {
         locale = language;
         const custom = describeThemeToken('--widget-card-color', i18n);
         for (const token of Object.keys(DEFAULT_THEME_TOKENS)) {
            const text = describeThemeToken(token, i18n);
            expect(text).not.toBe(custom);
            expect(text).not.toMatch(/control\.theme\.|:role:|:use:/);
            expect(/\p{Script=Arabic}/u.test(text)).toBe(language === 'fa');
         }
      }
   );

   it('describes palette steps by palette and step', () => {
      expect(describeThemeToken('--color-primary-600', i18n)).toContain(
         'hover'
      );
      expect(describeThemeToken('--color-error-50', i18n)).toContain('تاریک');
      expect(describeThemeToken('--color-primary', i18n)).toContain(
         'دکمهٔ اصلی'
      );
   });
});
