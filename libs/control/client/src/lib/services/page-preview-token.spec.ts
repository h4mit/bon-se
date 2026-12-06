import { pagePreviewToken } from './bon3-page.service';

describe('pagePreviewToken', () => {
   it('reads a well-formed preview token from a URL', () => {
      expect(
         pagePreviewToken(
            '/bon3/fa/cards?preview=true&previewToken=abc_-1.sig-_2'
         )
      ).toBe('abc_-1.sig-_2');
   });

   it('ignores missing or malformed tokens', () => {
      expect(pagePreviewToken('/bon3/fa/cards?preview=true')).toBeNull();
      expect(pagePreviewToken('/bon3/fa/cards')).toBeNull();
      expect(
         pagePreviewToken('/bon3/fa/cards?previewToken=<script>.x')
      ).toBeNull();
      expect(
         pagePreviewToken('/bon3/fa/cards?previewToken=onlyone')
      ).toBeNull();
   });
});
