import {
   authenticationReleaseProblems,
   AUTHENTICATION_WIDGET_MAX_BUNDLE_BYTES,
   isAuthenticationReleaseReady
} from '../policy/authentication-widget-release.policy';

describe('authentication widget release policy', () => {
   const ready = {
      widgetId: 'metabank-auth-0.1.0',
      version: '0.1.0',
      kind: 'authentication' as const,
      elementTag: 'mbw-metabank-auth',
      buildUrl: 'https://cdn.example/auth.en.js',
      integrity: `sha256-${Buffer.alloc(32).toString('base64')}`,
      artifactKey: 'widgets/auth/en.js',
      buildUrlFa: 'https://cdn.example/auth.fa.js',
      integrityFa: `sha256-${Buffer.alloc(32).toString('base64')}`,
      artifactKeyFa: 'widgets/auth/fa.js',
      metadataUrl: 'https://cdn.example/auth.release.json',
      metadataIntegrity: `sha256-${Buffer.alloc(32).toString('base64')}`,
      metadataArtifactKey: 'widgets/auth/release.json'
   };

   it('requires the fa, en and release-metadata artifacts with SRI', () => {
      expect(isAuthenticationReleaseReady(ready)).toBe(true);
      expect(
         authenticationReleaseProblems({
            ...ready,
            buildUrlFa: '',
            integrity: 'not-sri'
         })
      ).toEqual(['missing:buildUrlFa', 'invalid:integrity']);
   });

   it('uses the 20 MiB authentication upload ceiling', () => {
      expect(AUTHENTICATION_WIDGET_MAX_BUNDLE_BYTES).toBe(20_971_520);
   });
});
