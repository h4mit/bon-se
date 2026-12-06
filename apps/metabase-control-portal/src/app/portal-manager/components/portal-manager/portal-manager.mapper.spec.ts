import { describe, expect, it } from 'vitest';
import {
   buildPortalPayload,
   normalizeKeywords,
   portalFormPatch
} from '../../utils/portal-manager.mapper';
import { type PortalItem } from '../../types/portal-manager.types';

const portal: PortalItem = {
   portalName: 'demo',
   displayName: 'Demo',
   portalType: 'retail',
   status: 'active',
   supportedLanguages: ['fa', 'en'],
   channels: ['web'],
   domains: ['demo.example'],
   branding: {
      displayName: 'Demo',
      seoTitle: 'Demo SEO',
      seoDescription: 'Demo description',
      keywords: ['bank', 'portal'],
      shareImage: 'share-id',
      favicon: 'favicon-id',
      indexable: true
   }
};

describe('portal SEO form mapping', () => {
   it('loads persisted SEO fields into the form', () => {
      expect(portalFormPatch(portal)).toEqual(
         expect.objectContaining({
            seoTitle: 'Demo SEO',
            seoDescription: 'Demo description',
            keywords: 'bank, portal',
            shareImage: 'share-id',
            faviconKey: 'favicon-id',
            indexable: true
         })
      );
   });

   it('normalizes keywords and persists SEO fields', () => {
      const value = {
         ...portalFormPatch(portal),
         colors: {},
         keywords: 'bank، portal, bank',
         logoKey: '',
         authWidgetId: ''
      };

      expect(buildPortalPayload(value, portal).branding).toEqual(
         expect.objectContaining({
            seoTitle: 'Demo SEO',
            seoDescription: 'Demo description',
            keywords: ['bank', 'portal'],
            shareImage: 'share-id',
            favicon: 'favicon-id',
            indexable: true
         })
      );
   });

   it('forces private portal payloads to noindex', () => {
      const value = {
         ...portalFormPatch(portal),
         colors: {},
         portalType: 'private',
         logoKey: '',
         authWidgetId: '',
         indexable: true
      };

      expect(buildPortalPayload(value, portal).branding.indexable).toBe(false);
   });

   it('deduplicates Persian and Latin comma separated keywords', () => {
      expect(normalizeKeywords(' بانک،portal, بانک\nmobile ')).toEqual([
         'بانک',
         'portal',
         'mobile'
      ]);
   });

   it('round-trips a dynamic profile decision policy', () => {
      const value = {
         ...portalFormPatch(portal),
         colors: {},
         profileEndpointPath: '/api/metapod/v1/metati/me/profile',
         profileDecisionPath: 'attributes.has_account',
         profileRegisteredValues: 'false, false',
         profileVerifiedValues: 'true'
      };

      expect(buildPortalPayload(value, portal).profilePolicy).toEqual({
         endpointPath: '/api/metapod/v1/metati/me/profile',
         decisionPath: 'attributes.has_account',
         registeredValues: ['false'],
         verifiedValues: ['true']
      });
   });

   it('maps legacy KYC configuration to every enforcement boundary', () => {
      expect(portalFormPatch({ ...portal, kycEnabled: true })).toEqual(
         expect.objectContaining({
            kycRouteCheck: true,
            kycLayoutCheck: true,
            kycProxyCheck: true
         })
      );
   });

   it('persists only the selected KYC enforcement boundaries', () => {
      const value = {
         ...portalFormPatch(portal),
         colors: {},
         kycRouteCheck: false,
         kycLayoutCheck: true,
         kycProxyCheck: false
      };

      expect(buildPortalPayload(value, portal)).toEqual(
         expect.objectContaining({
            kycEnabled: true,
            kycChecks: ['layout']
         })
      );
   });

   it('sends an empty auth widget id to clear the existing assignment', () => {
      const assignedPortal: PortalItem = {
         ...portal,
         authWidgetId: 'metabank-auth-1.0.2'
      };
      const value = {
         ...portalFormPatch(assignedPortal),
         colors: {},
         logoKey: '',
         authWidgetId: ''
      };

      expect(buildPortalPayload(value, assignedPortal).authWidgetId).toBe('');
   });

   it('normalizes legacy theme token arrays before saving', () => {
      const value = {
         ...portalFormPatch(portal),
         colors: {},
         logoKey: '',
         authWidgetId: ''
      };
      const themes = [
         { name: 'light', tokens: { '--color-bg': '#ffffff' } },
         {
            name: 'dark',
            tokens: [] as unknown as Record<string, string>
         }
      ];

      const payload = buildPortalPayload(value, portal, 'light', themes);

      expect(payload.branding.themes).toEqual([
         { name: 'light', tokens: { '--color-bg': '#ffffff' } },
         { name: 'dark', tokens: {} }
      ]);
      expect(Array.isArray(payload.branding.themes[1].tokens)).toBe(false);
   });
});
