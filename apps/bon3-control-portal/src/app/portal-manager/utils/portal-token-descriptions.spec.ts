import { DEFAULT_THEME_TOKENS } from './portal-brandbook';
import { describeThemeToken } from './portal-token-descriptions';

describe('describeThemeToken', () => {
   it('describes every default palette token', () => {
      const custom = describeThemeToken('--widget-card-color');
      for (const token of Object.keys(DEFAULT_THEME_TOKENS)) {
         expect(describeThemeToken(token)).not.toBe(custom);
      }
   });

   it('describes palette steps by palette and step', () => {
      expect(describeThemeToken('--color-primary-600')).toContain('hover');
      expect(describeThemeToken('--color-error-50')).toContain('تاریک');
      expect(describeThemeToken('--color-primary')).toContain('دکمهٔ اصلی');
   });
});
