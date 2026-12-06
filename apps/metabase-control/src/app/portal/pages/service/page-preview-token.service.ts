import type { PreviewTokenPayload } from '../types/page-preview-token.service.types';
import { Injectable } from '@nestjs/common';
import type { ViewerClaims } from '@metabase-workspace/control/contracts';
import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';

const TOKEN_VERSION = 1;
const PREVIEW_TOKEN_TTL_SECONDS = 10 * 60;

/**
 * Short-lived, read-only permission to render one page draft.
 *
 * The Control Portal and the portals live on different domains, and the
 * admin session cookie is host-only, so the preview iframe on the portal
 * domain cannot carry the admin's `pages.read` claim. The admin API issues
 * this token instead; it is scoped to one portal and one page (by page name
 * and path), expires quickly and grants nothing but the draft render.
 */
@Injectable()
export class PagePreviewTokenService {
   private readonly key = Buffer.from(
      hkdfSync(
         'sha256',
         requiredEnvironmentVariable('METABASE_AUTH_SECRET'),
         'metabase-control',
         'page-preview-token',
         32
      )
   );

   issue(
      portal: string,
      pages: readonly string[],
      now = Date.now()
   ): { token: string; expiresAt: string } {
      const exp = Math.floor(now / 1000) + PREVIEW_TOKEN_TTL_SECONDS;
      const payload: PreviewTokenPayload = {
         v: TOKEN_VERSION,
         portal,
         pages: [...new Set(pages.filter(Boolean))],
         exp
      };
      const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
      return {
         token: `${body}.${this.sign(body)}`,
         expiresAt: new Date(exp * 1000).toISOString()
      };
   }

   /**
    * Drafts need an admin `pages.read` claim (same-origin, local dev) or a
    * preview token for this exact portal and page (the Control Portal
    * previews portals on another domain).
    */
   canRenderDraft(
      claims: ViewerClaims | null,
      token: string | undefined,
      portal: string,
      pagePath: string
   ): boolean {
      return (
         !!claims?.permissions.includes('pages.read') ||
         this.allows(token, portal, pagePath.replace(/^\/+|\/+$/g, ''))
      );
   }

   /** True only for an unexpired token issued for this portal and page. */
   allows(
      token: string | undefined,
      portal: string,
      page: string,
      now = Date.now()
   ): boolean {
      if (!token || token.length > 2048) return false;
      const [body, signature, extra] = token.split('.');
      if (!body || !signature || extra !== undefined) return false;

      const expected = Buffer.from(this.sign(body));
      const actual = Buffer.from(signature);
      if (
         expected.length !== actual.length ||
         !timingSafeEqual(expected, actual)
      ) {
         return false;
      }

      let payload: PreviewTokenPayload;
      try {
         payload = JSON.parse(
            Buffer.from(body, 'base64url').toString('utf8')
         ) as PreviewTokenPayload;
      } catch {
         return false;
      }
      return (
         payload?.v === TOKEN_VERSION &&
         payload.portal === portal &&
         Array.isArray(payload.pages) &&
         payload.pages.includes(page) &&
         typeof payload.exp === 'number' &&
         payload.exp > Math.floor(now / 1000)
      );
   }

   private sign(body: string): string {
      return createHmac('sha256', this.key).update(body).digest('base64url');
   }
}
