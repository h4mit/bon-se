import type { RankedRelease } from './types/widget-release.policy.types';

/**
 * The release browsers should load: the newest-first list's active stable
 * release, else its active canary, else its first active release.
 */
export function preferredRelease<T extends RankedRelease>(
   releases: readonly T[]
): T | null {
   const active = releases.filter(release => release.status === 'active');
   return (
      active.find(release => release.channel === 'stable') ??
      active.find(release => release.channel === 'canary') ??
      active[0] ??
      null
   );
}
