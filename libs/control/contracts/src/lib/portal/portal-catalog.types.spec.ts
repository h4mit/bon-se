import {
   isPortalKycCheckEnabled,
   resolvePortalKycChecks
} from './portal-catalog.types';

describe('portal KYC checks', () => {
   it('uses the explicit checks when they are persisted', () => {
      const configuration = {
         kycEnabled: true,
         kycChecks: ['layout'] as const
      };

      expect(resolvePortalKycChecks(configuration)).toEqual(['layout']);
      expect(isPortalKycCheckEnabled(configuration, 'route')).toBe(false);
      expect(isPortalKycCheckEnabled(configuration, 'layout')).toBe(true);
   });

   it('maps the legacy enabled flag to every check', () => {
      expect(resolvePortalKycChecks({ kycEnabled: true })).toEqual([
         'route',
         'layout',
         'proxy'
      ]);
   });

   it('maps the legacy disabled flag to no checks', () => {
      expect(resolvePortalKycChecks({ kycEnabled: false })).toEqual([]);
   });
});
