import { normalizeCssPadding } from './css-padding';

describe('normalizeCssPadding', () => {
   it('adds px to unitless numbers authored in the page builder', () => {
      expect(normalizeCssPadding('16')).toBe('16px');
      expect(normalizeCssPadding(' 12.5 ')).toBe('12.5px');
   });

   it('keeps zero and valid CSS lengths unchanged', () => {
      expect(normalizeCssPadding('0')).toBe('0');
      expect(normalizeCssPadding('1rem 8px')).toBe('1rem 8px');
   });

   it('drops empty and non-string values so no stale inline padding lingers', () => {
      expect(normalizeCssPadding('')).toBeNull();
      expect(normalizeCssPadding('   ')).toBeNull();
      expect(normalizeCssPadding(undefined)).toBeNull();
      expect(normalizeCssPadding(16)).toBeNull();
   });
});
