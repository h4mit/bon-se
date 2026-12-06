import { type PortalAuthConfig } from '@metabase-workspace/control/contracts';
import { type PortalEntity } from '../../schema/index';

export function buildPortalAuthConfig(
   portal: PortalEntity,
   requestedLang?: string
): PortalAuthConfig {
   const supportedLanguages = portal.supportedLanguages ?? [];
   const locale =
      requestedLang && supportedLanguages.includes(requestedLang)
         ? requestedLang
         : (supportedLanguages[0] ?? 'fa');
   const hasAuthentication = Boolean(portal.authWidgetId);

   return {
      portalName: portal.portalName,
      locale,
      displayName: portal.branding?.displayName || portal.displayName,
      authenticationRequired: hasAuthentication,
      introEnabled: hasAuthentication,
      loginEnabled: hasAuthentication,
      registrationEnabled: hasAuthentication,
      otpEnabled: hasAuthentication,
      passwordResetEnabled: hasAuthentication,
      widget: null
   };
}
