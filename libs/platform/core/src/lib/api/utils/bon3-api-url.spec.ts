import { bon3ApiUrl } from './bon3-api-url';

describe('bon3ApiUrl', () => {
   it('always targets this origin, whatever the host', () => {
      expect(bon3ApiUrl('fa/portal/context')).toBe('/api/fa/portal/context');
      expect(bon3ApiUrl('/auth/portal/me')).toBe('/api/auth/portal/me');
   });
});
