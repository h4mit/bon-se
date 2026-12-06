import { pagePreviewToken } from './metabase-page.service';

describe('pagePreviewToken', () => {
   it('reads a well-formed preview token from a URL', () => {
      expect(
         pagePreviewToken(
            '/metabank/fa/cards?preview=true&previewToken=abc_-1.sig-_2'
         )
      ).toBe('abc_-1.sig-_2');
   });

   it('ignores missing or malformed tokens', () => {
      expect(pagePreviewToken('/metabank/fa/cards?preview=true')).toBeNull();
      expect(pagePreviewToken('/metabank/fa/cards')).toBeNull();
      expect(
         pagePreviewToken('/metabank/fa/cards?previewToken=<script>.x')
      ).toBeNull();
      expect(
         pagePreviewToken('/metabank/fa/cards?previewToken=onlyone')
      ).toBeNull();
   });
});
