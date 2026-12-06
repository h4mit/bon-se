import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import type { AuthClaims, KycLevel } from '@bon3/control-contracts';
import { normalizeClaims } from '../policy/auth-roles';

/** Lifetime of an app access token (and of its cookie). */
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 8;

/** Expiry, in epoch seconds, of an access token issued now. */
export function accessTokenExpiry(): number {
   return Math.floor(Date.now() / 1000) + ACCESS_TOKEN_TTL_SECONDS;
}

/** Issues, signs and verifies the app's own JWT access tokens. */
@Injectable()
export class AccessTokenService {
   constructor(private readonly jwt: JwtService) {}

   issuePortalClaims(
      phone: string,
      roles: string[],
      permissions: string[] = [],
      kycLevel?: KycLevel
   ): AuthClaims {
      return normalizeClaims({
         authSource: 'portal',
         phone,
         roles,
         permissions,
         ...(kycLevel ? { kycLevel } : {}),
         exp: accessTokenExpiry()
      });
   }

   encode(claims: AuthClaims, portalSessionId?: string): string {
      return claims.authSource === 'portal'
         ? this.jwt.sign({ ...claims, jti: portalSessionId ?? randomUUID() })
         : this.jwt.sign(claims);
   }

   /** @throws UnauthorizedException for an invalid or expired token. */
   decode(token: string): AuthClaims {
      try {
         const claims = this.jwt.verify<AuthClaims>(token);
         if (claims.exp < Math.floor(Date.now() / 1000))
            throw new UnauthorizedException('token_expired');
         return normalizeClaims(claims);
      } catch {
         throw new UnauthorizedException('invalid_token');
      }
   }
}
