import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import type { AuthSessionEntity, UserEntity } from '../../schema/index';
import type { AuthTokenVaultService } from '../service/auth-token-vault.service';
import { PortalSessionRepositoryImpl } from '../repository/portal-session.repository.impl';

describe('PortalSessionRepositoryImpl session recovery', () => {
   it('revokes a widget session only when its portal and bound token both match', async () => {
      const updateOne = jest.fn().mockResolvedValue({ modifiedCount: 0 });
      const repository = new PortalSessionRepositoryImpl(
         {} as Model<UserEntity>,
         { updateOne } as unknown as Model<AuthSessionEntity>,
         { digest: () => 'bound-digest' } as unknown as AuthTokenVaultService
      );
      await expect(
         repository.revoke('session', 'access', 'retail')
      ).resolves.toBe(false);
      expect(updateOne).toHaveBeenCalledWith(
         expect.objectContaining({
            portalName: 'retail',
            active: true,
            authorizationHydrated: true,
            appAccessToken: 'bound-digest'
         }),
         expect.objectContaining({
            $set: expect.objectContaining({ active: false })
         })
      );
   });
   it('matches an active user session by the access token digest', async () => {
      const sessionLean = jest
         .fn()
         .mockResolvedValue({ sessionId: 'session-1' });
      const sessionModel = {
         findOne: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({ lean: sessionLean })
         })
      } as unknown as Model<AuthSessionEntity>;
      const tokenVault = {
         digest: jest.fn().mockReturnValue('access-digest')
      } as unknown as AuthTokenVaultService;
      const repository = new PortalSessionRepositoryImpl(
         {} as Model<UserEntity>,
         sessionModel,
         tokenVault
      );

      await expect(
         repository.recoverSessionId('09124587573', 'access-token')
      ).resolves.toBe('session-1');
      expect(tokenVault.digest).toHaveBeenCalledWith('access-token');
      expect(sessionModel.findOne).toHaveBeenCalledWith(
         expect.objectContaining({
            'portalClaims.phone': '09124587573',
            issuer: process.env.KEYCLOAK_ISSUER_URL,
            clientId: process.env.KEYCLOAK_CLIENT_ID,
            appAccessToken: 'access-digest',
            active: true
         })
      );
   });

   it('links a verified login by stable subject and starts an unhydrated portal session', async () => {
      const userId = new Types.ObjectId();
      const upsertUser = jest.fn().mockResolvedValue({ _id: userId });
      const saveSession = jest.fn().mockResolvedValue({});
      const repository = new PortalSessionRepositoryImpl(
         { findOneAndUpdate: upsertUser } as unknown as Model<UserEntity>,
         {
            findOneAndUpdate: saveSession
         } as unknown as Model<AuthSessionEntity>,
         {
            digest: jest.fn(() => 'bound'),
            encrypt: jest.fn(() => 'sealed')
         } as unknown as AuthTokenVaultService
      );
      const phone = '09123456789';
      const identity = {
         subject: 'imported-subject',
         phone,
         roles: [],
         groups: [],
         permissions: []
      };
      await repository.saveLogin(
         identity,
         { authSource: 'portal', phone, roles: [], permissions: [], exp: 60 },
         {
            accessToken: 'access',
            refreshToken: 'refresh',
            tokenType: 'Bearer',
            expiresIn: 60,
            refreshExpiresIn: 300
         },
         'app-token',
         { portalName: 'partner' }
      );
      expect(upsertUser).toHaveBeenCalledWith(
         { identitySubject: 'imported-subject' },
         expect.anything(),
         expect.anything()
      );
      expect(saveSession).toHaveBeenCalledWith(
         expect.anything(),
         {
            $set: expect.objectContaining({
               userId,
               issuer: process.env.KEYCLOAK_ISSUER_URL,
               clientId: process.env.KEYCLOAK_CLIENT_ID,
               portalName: 'partner',
               authorizationHydrated: false,
               portalClaims: { phone, roles: [], permissions: [] }
            })
         },
         expect.anything()
      );
   });

   it('reads project permissions from the bound session even if the user logged into another portal', async () => {
      const phone = '09123456789';
      const expires = new Date(Date.now() + 3600000).toISOString();
      const session = {
         userId: new Types.ObjectId(),
         metapodAccessExpiresAt: expires,
         portalClaims: {
            phone,
            roles: ['retail'],
            permissions: ['page:retail:view']
         }
      };
      const user = {
         phone,
         roles: ['other-project'],
         permissions: ['page:other:view']
      };
      const repository = new PortalSessionRepositoryImpl(
         {
            findOne: () => ({
               select: () => ({ lean: () => Promise.resolve(user) })
            })
         } as unknown as Model<UserEntity>,
         {
            findOne: () => ({ lean: () => Promise.resolve(session) })
         } as unknown as Model<AuthSessionEntity>,
         { digest: jest.fn(() => 'bound') } as unknown as AuthTokenVaultService
      );
      await expect(
         repository.claims('session-id', 'app-token')
      ).resolves.toMatchObject(session.portalClaims);
   });

   it('requires token binding, hydration and a live session for communications ownership', async () => {
      const userId = new Types.ObjectId();
      const sessionModel = {
         findOne: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
               lean: jest
                  .fn()
                  .mockResolvedValue({ userId, portalName: 'partner' })
            })
         })
      } as unknown as Model<AuthSessionEntity>;
      const vault = {
         digest: jest.fn().mockReturnValue('bound-digest')
      } as unknown as AuthTokenVaultService;
      const repository = new PortalSessionRepositoryImpl(
         {} as Model<UserEntity>,
         sessionModel,
         vault
      );
      await expect(
         repository.owner('session-1', 'access-token')
      ).resolves.toEqual({ userId, portalName: 'partner' });
      expect(sessionModel.findOne).toHaveBeenCalledWith(
         expect.objectContaining({
            sessionId: 'session-1',
            active: true,
            authorizationHydrated: true,
            appAccessToken: 'bound-digest',
            metapodAccessExpiresAt: expect.any(Object)
         })
      );
   });
});
