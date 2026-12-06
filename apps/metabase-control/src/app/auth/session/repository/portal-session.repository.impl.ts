import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import type {
   AuthClaims,
   MetapodIdentity,
   MetapodTokenSet
} from '@metabase-workspace/control/contracts';
import { AuthSessionEntity, UserEntity } from '../../schema/index';
import { AuthTokenVaultService } from '../service/auth-token-vault.service';
import { PortalSessionRepository } from './portal-session.repository';
import type {
   PortalLoginContext,
   PortalSessionOwner
} from '../types/portal-session.repository.types';

/** A Metapod access token this close to expiry is treated as expired. */
const METAPOD_ACCESS_REFRESH_WINDOW_MS = 30_000;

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
      identity: MetapodIdentity,
      claims: AuthClaims,
      tokens: MetapodTokenSet,
      appAccessToken: string,
      context: PortalLoginContext
   ): Promise<{ userId: Types.ObjectId; sessionId: string }> {
      const now = new Date();
      const user = await this.userModel.findOneAndUpdate(
         {
            $or: [
               { identitySubject: identity.subject },
               { phone: identity.phone }
            ]
         },
         {
            $set: {
               ...identityFields(identity, claims),
               active: true,
               lastLoginAt: now.toISOString()
            },
            $unset: {
               portalName: '',
               ...(claims.kycLevel ? {} : { kycLevel: '' })
            }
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
               authorizationHydrated: !identity.subject.startsWith('pending:'),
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

   async metapodAccessToken(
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
      const user = await this.userModel
         .findOne({ phone, active: true })
         .select({ _id: 1 })
         .lean();
      if (!user) return null;
      const session = await this.sessionModel
         .findOne({
            userId: user._id,
            appAccessToken: this.tokenVault.digest(appAccessToken),
            ...liveSession()
         })
         .select({ sessionId: 1 })
         .lean();
      return session?.sessionId ?? null;
   }

   async portalName(sessionId: string): Promise<string | null> {
      const session = await this.sessionModel
         .findOne({ sessionId, active: true })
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
      return this.portalClaims(session.userId, session.metapodAccessExpiresAt);
   }

   async hydrateAuthorization(
      sessionId: string,
      identity: MetapodIdentity,
      claims: AuthClaims,
      appAccessToken: string
   ): Promise<boolean> {
      const session = await this.sessionModel
         .findOne({ sessionId, active: true })
         .lean();
      if (!session) return false;

      const user = await this.userModel.updateOne(
         { _id: session.userId, active: true },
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
               authorizationHydrated: true
            }
         }
      );
      return updated.matchedCount === 1;
   }

   async refreshToken(sessionId: string): Promise<string | null> {
      const session = await this.sessionModel
         .findOne({ sessionId, active: true })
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
            active: true,
            authorizationHydrated: true,
            metapodRefreshExpiresAt: { $gt: new Date().toISOString() }
         })
         .lean();
      if (!session) return null;
      return this.portalClaims(session.userId, session.metapodRefreshExpiresAt);
   }

   async rotateTokens(
      sessionId: string,
      tokens: MetapodTokenSet,
      appAccessToken: string
   ): Promise<boolean> {
      const result = await this.sessionModel.updateOne(
         { sessionId, active: true, authorizationHydrated: true },
         { $set: this.tokenFields(new Date(), tokens, appAccessToken) }
      );
      return result.matchedCount === 1;
   }

   async revoke(sessionId: string, appAccessToken?: string): Promise<boolean> {
      const result = await this.sessionModel.updateOne(
         {
            sessionId,
            active: true,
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
      userId: Types.ObjectId,
      expiresAt: string
   ): Promise<AuthClaims | null> {
      const user = await this.userModel
         .findOne({ _id: userId, active: true })
         .lean();
      if (!user) return null;
      return {
         authSource: 'portal',
         phone: user.phone,
         roles: user.roles,
         permissions: user.permissions,
         kycLevel: user.kycLevel,
         exp: Math.floor(new Date(expiresAt).getTime() / 1000)
      };
   }

   private tokenFields(
      now: Date,
      tokens: MetapodTokenSet,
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

/** Active, with a Metapod access token outside the refresh window. */
function liveSession(): Record<string, unknown> {
   return {
      active: true,
      metapodAccessExpiresAt: {
         $gt: new Date(
            Date.now() + METAPOD_ACCESS_REFRESH_WINDOW_MS
         ).toISOString()
      }
   };
}

function identityFields(
   identity: MetapodIdentity,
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
