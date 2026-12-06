const OPERATING_SYSTEMS: readonly (readonly [RegExp, string])[] = [
   [/android/i, 'android'],
   [/iphone|ipad|ipod/i, 'ios'],
   [/windows/i, 'windows'],
   [/mac os x/i, 'macos'],
   [/linux|x11/i, 'linux']
];

/** Order matters: most browsers also name Chrome and Safari in their agent. */
const BROWSERS: readonly (readonly [RegExp, string])[] = [
   [/; wv\)/i, 'webview'],
   [/edg(a|ios)?\//i, 'edge'],
   [/opr\//i, 'opera'],
   [/samsungbrowser\//i, 'samsung'],
   [/firefox\/|fxios\//i, 'firefox'],
   [/chrome\/|crios\//i, 'chrome'],
   [/safari\//i, 'safari']
];

/** Bounded values, so reports can split by them without growing the mapping. */
export function clientLabels(
   userAgent: string | undefined
): Record<string, string> {
   return userAgent
      ? {
           'metabase.client.os': firstMatch(OPERATING_SYSTEMS, userAgent),
           'metabase.client.browser': firstMatch(BROWSERS, userAgent)
        }
      : {};
}

function firstMatch(
   patterns: readonly (readonly [RegExp, string])[],
   userAgent: string
): string {
   return patterns.find(([pattern]) => pattern.test(userAgent))?.[1] ?? 'other';
}
