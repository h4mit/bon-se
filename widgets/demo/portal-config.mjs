import { portalId } from './catalog.mjs';

export function portalConfig(locale) {
   const displayName = locale === 'fa' ? 'بن سه بانک' : 'Bon3 Bank';
   return {
      tenantId: portalId,
      locale,
      theme: 'light',
      supportedLanguages: ['fa', 'en'],
      channels: ['web', 'pwa', 'android', 'ios'],
      kycChecks: [],
      kycEnabled: false,
      settings: {
         currencyBase: 'irr',
         fontScale: 'md',
         fontFamily: 'yekan-bakh'
      },
      features: { dashboard: { enabled: true } },
      branding: {
         displayName,
         shortName: displayName,
         seoTitle: displayName,
         slogan:
            locale === 'fa'
               ? 'سرعت، پایداری، یکپارچگی'
               : 'Speed, Stability, Integration',
         logoUrls: { sidebar: '/api/assets/bon3-bank-symbol.svg' },
         indexable: false,
         defaultTheme: 'light',
         supportedThemes: ['light'],
         themeTokens: {},
         themes: [{ name: 'light', tokens: {} }]
      }
   };
}

export function authConfig(locale, widget) {
   return {
      portalName: portalId,
      locale,
      displayName: portalConfig(locale).branding.displayName,
      authenticationRequired: true,
      introEnabled: false,
      loginEnabled: true,
      registrationEnabled: true,
      otpEnabled: false,
      passwordResetEnabled: false,
      widget
   };
}

export function renderPage(page, releases, locale) {
   const sections = page.rows.map((row, index) => ({
      sectionId: 'section-' + index,
      type: 'widgets',
      direction: row.length > 1 ? 'horizontal' : 'vertical',
      items: row.map(key => {
         const release = releases[key];
         return {
            type: 'slot',
            slotId: key,
            widgetId: release.widgetId,
            widgetVersion: release.version,
            widgetBuildUrl: release.buildUrl,
            widgetElementTag: release.elementTag,
            widgetIntegrity: release.integrity,
            widgetConfig: release.config
         };
      })
   }));
   return {
      pageName: page.key,
      version: 1,
      status: 'published',
      kyc: { enabled: false, verified: false, level: 'registered' },
      schema: {
         layout: 'default',
         actionBar: { title: page[locale] },
         sections
      }
   };
}
