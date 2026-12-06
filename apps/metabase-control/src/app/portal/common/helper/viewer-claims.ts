import type {
   AuthClaims,
   ViewerClaims
} from '@metabase-workspace/control/contracts';

/** The audience-relevant part of a signed-in user; `null` for anonymous. */
export function viewerClaims(
   user: AuthClaims | undefined
): ViewerClaims | null {
   return user
      ? {
           username: user.phone,
           roles: user.roles ?? [],
           permissions: user.permissions ?? [],
           kycLevel: user.kycLevel
        }
      : null;
}
