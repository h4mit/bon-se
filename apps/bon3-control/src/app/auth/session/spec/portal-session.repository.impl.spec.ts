import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import type { AuthSessionEntity, UserEntity } from '../../schema/index';
import type { AuthTokenVaultService } from '../service/auth-token-vault.service';
import { PortalSessionRepositoryImpl } from '../repository/portal-session.repository.impl';

describe('PortalSessionRepositoryImpl session recovery', () => {
   it('matches an active user session by the access token digest', async () => {
      const userId = new Types.ObjectId();
      const userLean = jest.fn().mockResolvedValue({ _id: userId });
      const sessionLean = jest
         .fn()
         .mockResolvedValue({ sessionId: 'session-1' });
      const userModel = {
         findOne: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({ lean: userLean })
         })
      } as unknown as Model<UserEntity>;
      const sessionModel = {
         findOne: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({ lean: sessionLean })
         })
      } as unknown as Model<AuthSessionEntity>;
      const tokenVault = {
         digest: jest.fn().mockReturnValue('access-digest')
      } as unknown as AuthTokenVaultService;
      const repository = new PortalSessionRepositoryImpl(
         userModel,
         sessionModel,
         tokenVault
      );

      await expect(
         repository.recoverSessionId('09124587573', 'access-token')
      ).resolves.toBe('session-1');
      expect(userModel.findOne).toHaveBeenCalledWith({
         phone: '09124587573',
         active: true
      });
      expect(tokenVault.digest).toHaveBeenCalledWith('access-token');
      expect(sessionModel.findOne).toHaveBeenCalledWith(
         expect.objectContaining({
            userId,
            appAccessToken: 'access-digest',
            active: true
         })
      );
   });

   it('does not query sessions for an unknown user', async () => {
      const userModel = {
         findOne: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
               lean: jest.fn().mockResolvedValue(null)
            })
         })
      } as unknown as Model<UserEntity>;
      const sessionModel = {
         findOne: jest.fn()
      } as unknown as Model<AuthSessionEntity>;
      const repository = new PortalSessionRepositoryImpl(
         userModel,
         sessionModel,
         {} as AuthTokenVaultService
      );

      await expect(
         repository.recoverSessionId('09124587573', 'access-token')
      ).resolves.toBeNull();
      expect(sessionModel.findOne).not.toHaveBeenCalled();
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
