import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
   type OmniChannel,
   type PortalAuthConfig,
   type PortalBranding,
   type PortalRouteContext,
   resolvePortalKycChecks
} from '@metabase-workspace/control/contracts';
import { isAuthenticationReleaseReady } from '../../../widgets/policy/authentication-widget-release.policy';
import { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import { buildPortalAuthConfig } from '../helper/portal-auth-config';
import { PortalCatalogService } from './portal-catalog.service';
import { resolvePortalThemes } from '../policy/portal-theme.policy';

/** Public, per-locale configuration the portal shell boots with. */
@Injectable()
export class PortalRuntimeConfigService {
   constructor(
      private readonly catalog: PortalCatalogService,
      private readonly releases: WidgetReleaseRepository
   ) {}

   async runtimeConfig(
      portalName: string,
      requestedLang?: string
   ): Promise<Record<string, unknown>> {
      const portal = await this.catalog.getActive(portalName);
      const branding = portal.branding ?? ({} as PortalBranding);
      const themeConfig = resolvePortalThemes(branding);
      const kycChecks = resolvePortalKycChecks(portal);
      return {
         tenantId: portal.portalName,
         locale: pickLocale(portal.supportedLanguages, requestedLang),
         theme: themeConfig.defaultTheme,
         settings: {
            currencyBase: 'irr',
            fontScale: 'md',
            fontFamily: 'yekan-bakh'
         },
         features: portal.branding?.featureFlags ?? {},
         branding: {
            ...branding,
            ...themeConfig,
            supportedThemes: themeConfig.themes.map(theme => theme.name),
            themeTokens:
               themeConfig.themes.find(
                  theme => theme.name === themeConfig.defaultTheme
               )?.tokens ?? {},
            indexable:
               portal.portalType !== 'private' &&
               portal.status === 'active' &&
               (portal.branding?.indexable ?? true)
         },
         supportedLanguages: portal.supportedLanguages ?? [],
         channels: portal.channels ?? [],
         domains: portal.domains ?? [],
         kycEnabled: kycChecks.length > 0,
         kycChecks
      };
   }

   async routeContext(
      portalName: string,
      requestedLang?: string,
      channel: OmniChannel = 'web'
   ): Promise<PortalRouteContext> {
      const portal = await this.catalog.getActive(portalName);
      return {
         portalName: portal.portalName,
         locale: pickLocale(portal.supportedLanguages, requestedLang),
         channel,
         authenticationRequired: Boolean(portal.authWidgetId),
         ...(portal.branding?.favicon
            ? { favicon: portal.branding.favicon }
            : {})
      };
   }

   /** @throws ServiceUnavailableException when the auth bundle is unusable. */
   async authConfig(
      portalName: string,
      requestedLang?: string
   ): Promise<PortalAuthConfig> {
      const portal = await this.catalog.getActive(portalName);
      const config = buildPortalAuthConfig(portal, requestedLang);
      if (!portal.authWidgetId) return config;
      const release = await this.releases.active(
         portal.authWidgetId,
         'authentication'
      );
      if (!release || !isAuthenticationReleaseReady(release)) {
         throw new ServiceUnavailableException(
            'authentication_widget_unavailable'
         );
      }
      const locale = config.locale === 'fa' ? 'fa' : 'en';
      const localized = locale === 'fa' && release.buildUrlFa;
      return {
         ...config,
         widget: {
            widgetId: release.widgetId,
            version: release.version,
            elementTag: release.elementTag,
            buildUrl: (localized
               ? release.buildUrlFa
               : release.buildUrl
            ).replace('{locale}', locale),
            integrity: localized
               ? (release.integrityFa ?? '')
               : release.integrity,
            config: release.config ?? {}
         }
      };
   }
}

function pickLocale(
   supported: string[] | undefined,
   requested: string | undefined
): string {
   const languages = supported ?? [];
   return requested && languages.includes(requested)
      ? requested
      : (languages[0] ?? 'fa');
}
