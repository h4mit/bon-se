import { buildPortalAuthConfig } from '../helper/portal-auth-config';
import {
   type PortalBrandingEntity,
   type PortalEntity
} from '../../schema/index';

describe('buildPortalAuthConfig', () => {
   it('enables authentication when an auth widget is assigned', () => {
      const value = portal('metabank');
      value.authWidgetId = 'metabank-auth-0.1.0';
      value.channels = ['web', 'pwa', 'android', 'ios'];
      const config = buildPortalAuthConfig(value, 'fa');

      expect(config).toMatchObject({
         authenticationRequired: true,
         introEnabled: true,
         loginEnabled: true,
         registrationEnabled: true,
         otpEnabled: true,
         passwordResetEnabled: true
      });
      expect(config.widget).toBeNull();
   });

   it('disables authentication when no auth widget is assigned', () => {
      const value = portal('partner');

      const config = buildPortalAuthConfig(value, 'en');

      expect(config.authenticationRequired).toBe(false);
      expect(config.loginEnabled).toBe(false);
      expect(config.otpEnabled).toBe(false);
   });
});

function portal(portalName: string): PortalEntity {
   const fixture: Partial<PortalEntity> = {
      portalName,
      displayName: portalName,
      portalType: 'retail',
      status: 'active',
      supportedLanguages: ['fa', 'en'],
      channels: ['web'],
      domains: [],
      branding: {
         displayName: portalName,
         shortName: portalName,
         slogan: '',
         logoUrls: {},
         themeTokens: {},
         featureFlags: {}
      } as PortalBrandingEntity
   };
   return fixture as PortalEntity;
}
