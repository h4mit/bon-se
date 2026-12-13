export function portalConfig(portal, locale) {
   const displayName = portal.names[locale];
   const { primary, accent, bg, surface, ink, muted, line } = portal.colors;
   const tokens =
      portal.id === 'bon3-bank'
         ? {}
         : {
              '--color-primary': primary,
              '--color-primary-500': primary,
              '--color-accent': accent,
              '--color-bg': bg,
              '--color-surface': surface,
              '--color-text': ink,
              '--color-muted': muted,
              '--color-border': line
           };
   return {
      tenantId: portal.id,
      locale,
      theme: portal.theme,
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
         slogan: portal.slogans[locale],
         logoUrls: { sidebar: '/api/assets/bon3-bank-symbol.svg' },
         indexable: false,
         defaultTheme: portal.theme,
         supportedThemes: [portal.theme],
         themeTokens: tokens,
         themes: [{ name: portal.theme, tokens }]
      }
   };
}

export function authConfig(portal, locale, widget) {
   return {
      portalName: portal.id,
      locale,
      displayName: portal.names[locale],
      authenticationRequired: true,
      introEnabled: false,
      loginEnabled: true,
      registrationEnabled: portal.registration,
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
