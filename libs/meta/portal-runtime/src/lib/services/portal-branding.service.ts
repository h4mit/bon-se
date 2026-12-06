import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { RuntimeConfig } from '@metabase-workspace/meta/core';
import {
   canonicalOrigin,
   canonicalPath,
   portalAssetUrl
} from '../utils/portal-branding-urls';
import { PortalHead } from '../utils/portal-head';

const DEFAULT_FAVICON = '/favicon.ico?v=3';

@Injectable({ providedIn: 'root' })
export class PortalBrandingService {
   private readonly doc = inject(DOCUMENT);
   private readonly head = new PortalHead(this.doc);

   applyFavicon(favicon?: string): void {
      this.head.portalIcon(
         portalAssetUrl(this.doc, favicon) ?? DEFAULT_FAVICON
      );
   }

   apply(config: RuntimeConfig): void {
      const branding = config.branding ?? {};

      const tokens =
         branding.themes?.find(theme => theme.name === config.theme)?.tokens ??
         branding.themeTokens ??
         {};
      const root = this.doc.documentElement;

      Object.entries(tokens).forEach(([key, value]) => {
         root.style.setProperty(key, value);
      });

      if (tokens['--color-primary-500']) {
         root.style.setProperty(
            '--color-primary',
            tokens['--color-primary-500']
         );
      }
      if (tokens['--color-secondary-500']) {
         root.style.setProperty(
            '--color-secondary',
            tokens['--color-secondary-500']
         );
      }

      const isPersian = config.locale === 'fa';
      const portalName =
         branding.displayName?.trim() || branding.shortName?.trim();
      const name = portalName || (isPersian ? 'بن سه' : 'Bon3');
      const shortName = branding.shortName || name;
      const themeColor =
         tokens['--color-primary-500'] ||
         tokens['--color-primary'] ||
         (portalName ? '#26619C' : '#201a38');
      const portalIcon =
         portalAssetUrl(this.doc, branding.favicon) ||
         branding.logoUrls?.['app'] ||
         branding.logoUrls?.['sidebar'];
      const title =
         branding.seoTitle?.trim() ||
         (portalName
            ? `${portalName} | ${isPersian ? 'شعبه مجازی بانک' : 'Digital Banking'}`
            : name);
      const slogan = branding.slogan?.trim();
      const defaultSlogan = isPersian
         ? 'سرعت، پایداری، یکپارچگی'
         : 'Speed, Stability, Integration';
      const description =
         branding.seoDescription?.trim() ||
         (portalName
            ? isPersian
               ? `${portalName}، شعبه مجازی بانک${slogan ? `؛ ${slogan}` : ' برای دسترسی امن به خدمات بانکداری آنلاین'}`
               : `${portalName} digital banking portal${slogan ? ` — ${slogan}` : ' for secure online banking services'}`
            : slogan || defaultSlogan);
      const origin = canonicalOrigin(this.doc, config.domains);
      const canonical = new URL(canonicalPath(this.doc, config), origin).href;
      const siteUrl = new URL(
         `/${encodeURIComponent(config.tenantId)}/${encodeURIComponent(config.locale)}/`,
         this.doc.location.origin
      ).href;
      const shareImage =
         portalAssetUrl(this.doc, branding.shareImage) ||
         portalIcon ||
         DEFAULT_FAVICON;
      const indexable = branding.indexable ?? true;

      this.doc.title = title;
      this.head.meta('description', description);
      this.head.meta(
         'robots',
         indexable
            ? 'index, follow, max-image-preview:large'
            : 'noindex, nofollow'
      );
      if (branding.keywords?.length) {
         this.head.meta('keywords', branding.keywords.join(', '));
      } else {
         this.head.removeMeta('keywords');
      }
      this.head.meta('application-name', name);
      this.head.meta('apple-mobile-web-app-title', shortName);
      this.head.meta('theme-color', themeColor);
      this.head.propertyMeta('og:type', 'website');
      this.head.propertyMeta('og:title', title);
      this.head.propertyMeta('og:description', description);
      this.head.propertyMeta('og:url', canonical);
      this.head.propertyMeta('og:site_name', name);
      this.head.propertyMeta('og:locale', isPersian ? 'fa_IR' : 'en_US');
      this.head.meta('twitter:card', 'summary');
      this.head.meta('twitter:title', title);
      this.head.meta('twitter:description', description);
      if (shareImage) {
         this.head.propertyMeta('og:image', shareImage);
         this.head.meta('twitter:image', shareImage);
      } else {
         this.head.removePropertyMeta('og:image');
         this.head.removeMeta('twitter:image');
      }
      this.head.link('canonical', canonical);
      this.head.structuredData({
         '@context': 'https://schema.org',
         '@type': 'WebSite',
         name,
         alternateName: shortName,
         url: siteUrl,
         description,
         inLanguage: config.locale
      });
      this.applyFavicon(branding.favicon);
      this.head.link('apple-touch-icon', '/icons/icon-192.png?v=3');
      this.head.link('manifest', '/manifest.webmanifest');
   }
}
