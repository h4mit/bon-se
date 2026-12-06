import { metabaseApiUrl } from './metabase-api-url';

describe('metabaseApiUrl', () => {
   it('always targets this origin, whatever the host', () => {
      expect(metabaseApiUrl('fa/portal/context')).toBe(
         '/api/fa/portal/context'
      );
      expect(metabaseApiUrl('/auth/portal/me')).toBe('/api/auth/portal/me');
   });
});
