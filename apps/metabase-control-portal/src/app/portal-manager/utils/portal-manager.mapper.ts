import type { PortalManagerFormValue } from '../types/portal-manager.mapper.types';
import { brandTokenMap } from './portal-brandbook';
import {
   PortalItem,
   PortalThemeDefinition
} from '../types/portal-manager.types';
import {
   resolvePortalKycChecks,
   type PortalKycCheck
} from '@metabase-workspace/control/contracts';

export function portalFormPatch(portal: PortalItem) {
   const brand = portal.branding ?? {};
   const kycChecks = resolvePortalKycChecks(portal);
   return {
      portalName: portal.portalName,
      displayName: portal.displayName,
      shortName: brand.shortName ?? '',
      slogan: brand.slogan ?? '',
      seoTitle: brand.seoTitle ?? '',
      seoDescription: brand.seoDescription ?? '',
      keywords: (brand.keywords ?? []).join(', '),
      shareImage: brand.shareImage ?? '',
      faviconKey: brand.favicon ?? brand.assetKeys?.['favicon'] ?? '',
      indexable: brand.indexable ?? portal.portalType !== 'private',
      portalType: portal.portalType,
      status: portal.status,
      supportedLanguages: portal.supportedLanguages || ['fa'],
      domains: portal.domains || [],
      channels: portal.channels,
      supportedThemes: brand.supportedThemes || ['default'],
      logoKey: brand.assetKeys?.['logo'] ?? brand.logoUrls?.['sidebar'] ?? '',
      authWidgetId: portal.authWidgetId ?? '',
      kycRouteCheck: kycChecks.includes('route'),
      kycLayoutCheck: kycChecks.includes('layout'),
      kycProxyCheck: kycChecks.includes('proxy'),
      profileEndpointPath: portal.profilePolicy?.endpointPath ?? '',
      profileDecisionPath: portal.profilePolicy?.decisionPath ?? '',
      profileRegisteredValues: (
         portal.profilePolicy?.registeredValues ?? []
      ).join(', '),
      profileVerifiedValues: (portal.profilePolicy?.verifiedValues ?? []).join(
         ', '
      )
   };
}

export function buildPortalPayload(
   value: PortalManagerFormValue,
   activePortal: PortalItem | undefined,
   defaultTheme = activePortal?.branding?.defaultTheme ?? 'default',
   themes: PortalThemeDefinition[] = activePortal?.branding?.themes ?? [
      {
         name: defaultTheme,
         tokens:
            activePortal?.branding?.themeTokens ?? brandTokenMap(value.colors)
      }
   ]
) {
   const portalName = value.portalName.trim().toLowerCase();
   const existingBrand = activePortal?.branding;
   const normalizedThemes = themes.map(theme => ({
      ...theme,
      tokens: normalizeThemeTokens(theme.tokens)
   }));
   const kycChecks: PortalKycCheck[] = [
      ...(value.kycRouteCheck ? (['route'] as const) : []),
      ...(value.kycLayoutCheck ? (['layout'] as const) : []),
      ...(value.kycProxyCheck ? (['proxy'] as const) : [])
   ];
   return {
      portalName,
      displayName: value.displayName,
      portalType: value.portalType,
      status: value.status,
      supportedLanguages: value.supportedLanguages,
      channels: value.channels,
      domains: normalizeDomains(value.domains.join(',')),
      authWidgetId: value.authWidgetId.trim(),
      kycEnabled: kycChecks.length > 0,
      kycChecks,
      profilePolicy:
         value.profileEndpointPath && value.profileDecisionPath
            ? {
                 endpointPath: value.profileEndpointPath.trim(),
                 decisionPath: value.profileDecisionPath.trim(),
                 registeredValues: normalizeValues(
                    value.profileRegisteredValues
                 ),
                 verifiedValues: normalizeValues(value.profileVerifiedValues)
              }
            : undefined,
      branding: {
         displayName: value.displayName,
         shortName: value.shortName,
         slogan: value.slogan,
         seoTitle: value.seoTitle,
         seoDescription: value.seoDescription,
         keywords: normalizeKeywords(value.keywords),
         shareImage: value.shareImage,
         favicon: value.faviconKey,
         indexable: value.portalType === 'private' ? false : value.indexable,
         defaultTheme,
         themes: normalizedThemes,
         supportedThemes: normalizedThemes.map(theme => theme.name),
         assetKeys: {
            ...(existingBrand?.assetKeys ?? {}),
            logo: value.logoKey,
            favicon: value.faviconKey
         },
         logoUrls: existingBrand?.logoUrls ?? {},
         themeTokens:
            normalizedThemes.find(theme => theme.name === defaultTheme)
               ?.tokens ?? brandTokenMap(value.colors),
         featureFlags: {
            ...(existingBrand?.featureFlags ?? {}),
            dashboard: { enabled: true },
            transfers: { enabled: true },
            settings: { enabled: true }
         }
      }
   };
}

function normalizeThemeTokens(
   tokens: Record<string, string>
): Record<string, string> {
   if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) {
      return {};
   }
   return { ...tokens };
}

function normalizeValues(value: string): string[] {
   return [
      ...new Set(
         value
            .split(',')
            .map(item => item.trim())
            .filter(Boolean)
      )
   ];
}

export function normalizeKeywords(value: string): string[] {
   return [
      ...new Set(
         value
            .split(/[،,\n]/)
            .map(keyword => keyword.trim())
            .filter(Boolean)
      )
   ];
}

export function normalizeDomains(value: string): string[] {
   return [
      ...new Set(
         value
            .split(/[\n,]/)
            .map(domain => domain.trim().toLowerCase())
            .filter(Boolean)
      )
   ];
}
