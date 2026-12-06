import { PagePreviewTokenService } from '../service/page-preview-token.service';

describe('PagePreviewTokenService', () => {
   const previousSecret = process.env.METABASE_AUTH_SECRET;
   let tokens: PagePreviewTokenService;
   const now = Date.UTC(2026, 8, 30, 12, 0, 0);

   beforeEach(() => {
      process.env.METABASE_AUTH_SECRET = 'a'.repeat(48);
      tokens = new PagePreviewTokenService();
   });

   afterAll(() => {
      if (previousSecret === undefined) delete process.env.METABASE_AUTH_SECRET;
      else process.env.METABASE_AUTH_SECRET = previousSecret;
   });

   it('allows the issued page by name or path until it expires', () => {
      const { token, expiresAt } = tokens.issue(
         'metabank',
         ['cards', 'my-cards'],
         now
      );

      expect(tokens.allows(token, 'metabank', 'cards', now)).toBe(true);
      expect(tokens.allows(token, 'metabank', 'my-cards', now)).toBe(true);
      expect(new Date(expiresAt).getTime()).toBe(now + 10 * 60 * 1000);
      expect(
         tokens.allows(token, 'metabank', 'cards', now + 10 * 60 * 1000)
      ).toBe(false);
   });

   it('is scoped to one portal and one page', () => {
      const { token } = tokens.issue('metabank', ['cards'], now);

      expect(tokens.allows(token, 'metati', 'cards', now)).toBe(false);
      expect(tokens.allows(token, 'metabank', 'dashboard', now)).toBe(false);
   });

   it('rejects tampered, foreign and malformed tokens', () => {
      const { token } = tokens.issue('metabank', ['cards'], now);
      const [body, signature] = token.split('.');
      const forgedBody = Buffer.from(
         JSON.stringify({
            v: 1,
            portal: 'metabank',
            pages: ['dashboard'],
            exp: now / 1000 + 600
         })
      ).toString('base64url');

      expect(
         tokens.allows(
            `${forgedBody}.${signature}`,
            'metabank',
            'dashboard',
            now
         )
      ).toBe(false);
      expect(
         tokens.allows(`${body}.x${signature}`, 'metabank', 'cards', now)
      ).toBe(false);
      for (const value of [undefined, '', 'abc', `${token}.extra`, 'a.b']) {
         expect(tokens.allows(value, 'metabank', 'cards', now)).toBe(false);
      }

      process.env.METABASE_AUTH_SECRET = 'b'.repeat(48);
      const otherInstance = new PagePreviewTokenService();
      expect(otherInstance.allows(token, 'metabank', 'cards', now)).toBe(false);
   });
});
