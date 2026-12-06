import { PagePreviewTokenService } from '../service/page-preview-token.service';

describe('PagePreviewTokenService', () => {
   const previousSecret = process.env.BON3_AUTH_SECRET;
   let tokens: PagePreviewTokenService;
   const now = Date.UTC(2026, 8, 30, 12, 0, 0);

   beforeEach(() => {
      process.env.BON3_AUTH_SECRET = 'a'.repeat(48);
      tokens = new PagePreviewTokenService();
   });

   afterAll(() => {
      if (previousSecret === undefined) delete process.env.BON3_AUTH_SECRET;
      else process.env.BON3_AUTH_SECRET = previousSecret;
   });

   it('allows the issued page by name or path until it expires', () => {
      const { token, expiresAt } = tokens.issue(
         'bon3',
         ['cards', 'my-cards'],
         now
      );

      expect(tokens.allows(token, 'bon3', 'cards', now)).toBe(true);
      expect(tokens.allows(token, 'bon3', 'my-cards', now)).toBe(true);
      expect(new Date(expiresAt).getTime()).toBe(now + 10 * 60 * 1000);
      expect(tokens.allows(token, 'bon3', 'cards', now + 10 * 60 * 1000)).toBe(
         false
      );
   });

   it('is scoped to one portal and one page', () => {
      const { token } = tokens.issue('bon3', ['cards'], now);

      expect(tokens.allows(token, 'bon3-partner', 'cards', now)).toBe(false);
      expect(tokens.allows(token, 'bon3', 'dashboard', now)).toBe(false);
   });

   it('rejects tampered, foreign and malformed tokens', () => {
      const { token } = tokens.issue('bon3', ['cards'], now);
      const [body, signature] = token.split('.');
      const forgedBody = Buffer.from(
         JSON.stringify({
            v: 1,
            portal: 'bon3',
            pages: ['dashboard'],
            exp: now / 1000 + 600
         })
      ).toString('base64url');

      expect(
         tokens.allows(`${forgedBody}.${signature}`, 'bon3', 'dashboard', now)
      ).toBe(false);
      expect(tokens.allows(`${body}.x${signature}`, 'bon3', 'cards', now)).toBe(
         false
      );
      for (const value of [undefined, '', 'abc', `${token}.extra`, 'a.b']) {
         expect(tokens.allows(value, 'bon3', 'cards', now)).toBe(false);
      }

      process.env.BON3_AUTH_SECRET = 'b'.repeat(48);
      const otherInstance = new PagePreviewTokenService();
      expect(otherInstance.allows(token, 'bon3', 'cards', now)).toBe(false);
   });
});
