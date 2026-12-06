import { keycloakUserLabels } from '../helper/user-labels';

function token(payload: unknown): string {
   const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
   return `header.${body}.signature`;
}

describe('keycloakUserLabels', () => {
   it('reads the three viewer fields and nothing else', () => {
      expect(
         keycloakUserLabels(
            token({
               preferred_username: 'viewer',
               national_code: '0000000000',
               mobile: '09120000000',
               email: 'viewer@example.com',
               sid: 'session'
            })
         )
      ).toEqual({
         'bon3.user.username': 'viewer',
         'bon3.user.national_code': '0000000000',
         'bon3.user.phone': '09120000000'
      });
   });

   it('skips missing and non-text fields', () => {
      expect(
         keycloakUserLabels(token({ preferred_username: '', mobile: 912 }))
      ).toEqual({});
   });

   it('adds nothing for a malformed token', () => {
      expect(keycloakUserLabels('not-a-token')).toEqual({});
      expect(keycloakUserLabels('a.bm90LWpzb24.c')).toEqual({});
   });
});
