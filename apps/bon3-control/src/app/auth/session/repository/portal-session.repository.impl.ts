import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';
import type {
   AuthClaims,
   KeycloakIdentity,
   KeycloakTokenSet
} from '@bon3/control-contracts';
import { AuthSessionEntity, UserEntity } from '../../schema/index';
import { AuthTokenVaultService } from '../service/auth-token-vault.service';
import { PortalSessionRepository } from './portal-session.repository';
import type {
   PortalLoginContext,
   PortalSessionOwner
} from '../types/portal-session.repository.types';

/** A Keycloak access token this close to expiry is treated as expired. */
const ACCESS_REFRESH_WINDOW_MS = 30_000;

@Injectable()
export class PortalSessionRepositoryImpl implements PortalSessionRepository {
   constructor(
      @InjectModel(UserEntity.name)
      private readonly userModel: Model<UserEntity>,
      @InjectModel(AuthSessionEntity.name)
      private readonly sessionModel: Model<AuthSessionEntity>,
      private readonly tokenVault: AuthTokenVaultService
   ) {}

   async saveLogin(
      identity: KeycloakIdentity,
      claims: AuthClaims,
      tokens: KeycloakTokenSet,
      appAccessToken: string,
      context: PortalLoginContext
   ): Promise<{ userId: Types.ObjectId; sessionId: string }> {
      const now = new Date();
      const user = await this.userModel.findOneAndUpdate(
         { identitySubject: identity.subject },
         {
            $set: {
               phone: identity.phone,
               lastLoginAt: now.toISOString()
            },
            $setOnInsert: { active: true },
            $unset: { portalName: '' }
         },
         { returnDocument: 'after', upsert: true }
      );

      const sessionId = context.sessionId ?? randomUUID();
      await this.sessionModel.findOneAndUpdate(
         { sessionId },
         {
            $set: {
               userId: user._id,
               sessionId,
               portalName: context.portalName,
               ...this.tokenFields(now, tokens, appAccessToken),
               authorizationHydrated: false,
               ...providerBinding(),
               portalClaims: sessionClaims(claims),
               active: true,
               userAgent: context.userAgent,
               ipAddress: context.ipAddress,
               revokedAt: undefined
            }
         },
         { returnDocument: 'after', upsert: true }
      );
      return { userId: user._id, sessionId };
   }

   async keycloakAccessToken(
      sessionId: string,
      appAccessToken?: string
   ): Promise<string | null> {
      const session = await this.sessionModel
         .findOne({
            sessionId,
            ...liveSession(),
            ...(appAccessToken
               ? {
                    appAccessToken: this.tokenVault.digest(appAccessToken),
                    authorizationHydrated: true
                 }
               : {})
         })
         .lean();
      return session?.metapodAccessToken
         ? this.decryptOrNull(session.metapodAccessToken)
         : null;
   }

   async recoverSessionId(
      phone: string,
      appAccessToken: string
   ): Promise<string | null> {
      const session = await this.sessionModel
         .findOne({
            'portalClaims.phone': phone,
            appAccessToken: this.tokenVault.digest(appAccessToken),
            ...liveSession()
         })
         .select({ sessionId: 1 })
         .lean();
      return session?.sessionId ?? null;
   }

   async portalName(sessionId: string): Promise<string | null> {
      const session = await this.sessionModel
         .findOne({ sessionId, ...providerBinding(), active: true })
         .select({ portalName: 1 })
         .lean();
      return session?.portalName ?? null;
   }

   async owner(
      sessionId: string,
      appAccessToken?: string
   ): Promise<PortalSessionOwner | null> {
      const session = await this.sessionModel
         .findOne({
            sessionId,
            ...providerBinding(),
            active: true,
            ...(appAccessToken
               ? {
                    ...liveSession(),
                    appAccessToken: this.tokenVault.digest(appAccessToken),
                    authorizationHydrated: true
                 }
               : {})
         })
         .select({ userId: 1, portalName: 1 })
         .lean();
      if (!session?.portalName) return null;
      return { userId: session.userId, portalName: session.portalName };
   }

   async claims(
      sessionId: string,
      appAccessToken: string
   ): Promise<AuthClaims | null> {
      const session = await this.sessionModel
         .findOne({
            sessionId,
            appAccessToken: this.tokenVault.digest(appAccessToken),
            ...liveSession()
         })
         .lean();
      if (!session) return null;
      return this.portalClaims(session, session.metapodAccessExpiresAt);
   }

   async hydrateAuthorization(
      sessionId: string,
      identity: KeycloakIdentity,
      claims: AuthClaims,
      appAccessToken: string
   ): Promise<boolean> {
      const session = await this.sessionModel
         .findOne({ sessionId, ...providerBinding(), active: true })
         .lean();
      if (!session) return false;

      const user = await this.userModel.updateOne(
         {
            _id: session.userId,
            identitySubject: identity.subject,
            active: true
         },
         {
            $set: identityFields(identity, claims),
            ...(claims.kycLevel ? {} : { $unset: { kycLevel: '' } })
         }
      );
      if (user.matchedCount !== 1) return false;

      const updated = await this.sessionModel.updateOne(
         { _id: session._id, active: true },
         {
            $set: {
               appAccessToken: this.tokenVault.digest(appAccessToken),
               authorizationHydrated: true,
               portalClaims: sessionClaims(claims)
            }
         }
      );
      return updated.matchedCount === 1;
   }

   async refreshToken(sessionId: string): Promise<string | null> {
      const session = await this.sessionModel
         .findOne({ sessionId, ...providerBinding(), active: true })
         .lean();
      if (!session) return null;
      if (new Date(session.metapodRefreshExpiresAt).getTime() <= Date.now())
         return null;
      return this.decryptOrNull(session.metapodRefreshToken);
   }

   async claimsForRefresh(
      sessionId: string,
      appAccessToken: string
   ): Promise<AuthClaims | null> {
      const session = await this.sessionModel
         .findOne({
            sessionId,
            appAccessToken: this.tokenVault.digest(appAccessToken),
            ...providerBinding(),
            active: true,
            authorizationHydrated: true,
            metapodRefreshExpiresAt: { $gt: new Date().toISOString() }
         })
         .lean();
      if (!session) return null;
      return this.portalClaims(session, session.metapodRefreshExpiresAt);
   }

   async rotateTokens(
      sessionId: string,
      tokens: KeycloakTokenSet,
      appAccessToken: string
   ): Promise<boolean> {
      const result = await this.sessionModel.updateOne(
         {
            sessionId,
            ...providerBinding(),
            active: true,
            authorizationHydrated: true
         },
         { $set: this.tokenFields(new Date(), tokens, appAccessToken) }
      );
      return result.matchedCount === 1;
   }

   async revoke(
      sessionId: string,
      appAccessToken?: string,
      portalName?: string
   ): Promise<boolean> {
      const result = await this.sessionModel.updateOne(
         {
            sessionId,
            ...providerBinding(),
            active: true,
            ...(portalName ? { portalName, authorizationHydrated: true } : {}),
            ...(appAccessToken
               ? { appAccessToken: this.tokenVault.digest(appAccessToken) }
               : {})
         },
         { $set: { active: false, revokedAt: new Date().toISOString() } }
      );
      return result.modifiedCount > 0;
   }

   /** Claims of an active user, expiring with the given session deadline. */
   private async portalClaims(
      session: Pick<AuthSessionEntity, 'userId' | 'portalClaims'>,
      expiresAt: string
   ): Promise<AuthClaims | null> {
      const user = await this.userModel
         .findOne({ _id: session.userId, active: true })
         .select({ _id: 1 })
         .lean();
      if (!user || !session.portalClaims) return null;
      return {
         authSource: 'portal',
         ...session.portalClaims,
         exp: Math.floor(new Date(expiresAt).getTime() / 1000)
      };
   }

   private tokenFields(
      now: Date,
      tokens: KeycloakTokenSet,
      appAccessToken: string
   ): Partial<AuthSessionEntity> {
      return {
         appAccessToken: this.tokenVault.digest(appAccessToken),
         metapodAccessToken: this.tokenVault.encrypt(tokens.accessToken),
         metapodRefreshToken: this.tokenVault.encrypt(tokens.refreshToken),
         metapodIdToken: tokens.idToken
            ? this.tokenVault.encrypt(tokens.idToken)
            : undefined,
         metapodAccessExpiresAt: expiryDate(
            now,
            tokens.expiresIn
         ).toISOString(),
         metapodRefreshExpiresAt: expiryDate(
            now,
            tokens.refreshExpiresIn
         ).toISOString(),
         purgeAt: expiryDate(now, tokens.refreshExpiresIn)
      };
   }

   private decryptOrNull(value: string): string | null {
      try {
         return this.tokenVault.decrypt(value);
      } catch {
         return null;
      }
   }
}

/** Active, with a Keycloak access token outside the refresh window. */
function providerBinding(): { issuer: string; clientId: string } {
   return {
      issuer: requiredEnvironmentVariable('KEYCLOAK_ISSUER_URL').replace(
         /\/+$/,
         ''
      ),
      clientId: requiredEnvironmentVariable('KEYCLOAK_CLIENT_ID')
   };
}

function sessionClaims(claims: AuthClaims): AuthSessionEntity['portalClaims'] {
   return {
      phone: claims.phone,
      roles: claims.roles,
      permissions: claims.permissions,
      ...(claims.kycLevel ? { kycLevel: claims.kycLevel } : {})
   };
}

function liveSession(): Record<string, unknown> {
   return {
      ...providerBinding(),
      active: true,
      metapodAccessExpiresAt: {
         $gt: new Date(Date.now() + ACCESS_REFRESH_WINDOW_MS).toISOString()
      }
   };
}

function identityFields(
   identity: KeycloakIdentity,
   claims: AuthClaims
): Partial<UserEntity> {
   return {
      identitySubject: identity.subject,
      phone: claims.phone,
      email: identity.email,
      displayName: identity.displayName,
      groups: identity.groups,
      roles: claims.roles,
      permissions: claims.permissions,
      ...(claims.kycLevel ? { kycLevel: claims.kycLevel } : {})
   };
}

function expiryDate(from: Date, seconds: number): Date {
   return new Date(from.getTime() + Math.max(seconds, 0) * 1000);
}
