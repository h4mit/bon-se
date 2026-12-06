import { type WidgetRelease } from '@metabase-workspace/control/contracts';

export const WIDGET_RELEASE_MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const AUTHENTICATION_WIDGET_MAX_BUNDLE_BYTES =
   WIDGET_RELEASE_MAX_UPLOAD_BYTES;

const INTEGRITY_PATTERN = /^sha(?:256|384|512)-[A-Za-z0-9+/]+={0,2}$/;

export function authenticationReleaseProblems(
   release: Partial<WidgetRelease>
): string[] {
   const required: (keyof WidgetRelease)[] = [
      'widgetId',
      'version',
      'elementTag',
      'buildUrl',
      'integrity',
      'artifactKey',
      'buildUrlFa',
      'integrityFa',
      'artifactKeyFa',
      'metadataUrl',
      'metadataIntegrity',
      'metadataArtifactKey'
   ];
   const problems = required
      .filter(key => !stringValue(release[key]))
      .map(key => `missing:${key}`);

   for (const key of [
      'integrity',
      'integrityFa',
      'metadataIntegrity'
   ] as const) {
      const value = stringValue(release[key]);
      if (value && !INTEGRITY_PATTERN.test(value)) {
         problems.push(`invalid:${key}`);
      }
   }
   if (release.kind && release.kind !== 'authentication') {
      problems.push('invalid:kind');
   }
   return problems;
}

export function isAuthenticationReleaseReady(
   release: Partial<WidgetRelease>
): boolean {
   return authenticationReleaseProblems(release).length === 0;
}

function stringValue(value: unknown): string {
   return typeof value === 'string' ? value.trim() : '';
}
