import { metapodUserLabels } from '../helper/user-labels';

function token(payload: unknown): string {
   const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
   return `header.${body}.signature`;
}

describe('metapodUserLabels', () => {
   it('reads the three viewer fields and nothing else', () => {
      expect(
         metapodUserLabels(
            token({
               preferred_username: 'viewer',
               national_code: '0000000000',
               mobile: '09120000000',
               email: 'viewer@example.com',
               sid: 'session'
            })
         )
      ).toEqual({
         'metabase.user.username': 'viewer',
         'metabase.user.national_code': '0000000000',
         'metabase.user.phone': '09120000000'
      });
   });

   it('skips missing and non-text fields', () => {
      expect(
         metapodUserLabels(token({ preferred_username: '', mobile: 912 }))
      ).toEqual({});
   });

   it('adds nothing for a malformed token', () => {
      expect(metapodUserLabels('not-a-token')).toEqual({});
      expect(metapodUserLabels('a.bm90LWpzb24.c')).toEqual({});
   });
});
