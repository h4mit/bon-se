import { TestBed } from '@angular/core/testing';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { PortalAuthError, PortalAuthService } from './portal-auth.service';
import { CapacitorPortalBiometricAdapter } from './portal-biometric-native.adapter';
import { PortalCredentialVerificationService } from './portal-credential-verification.service';
import {
   PortalBiometricError,
   PortalBiometricService
} from './portal-biometric.service';

describe('PortalBiometricService', () => {
   const native = {
      isNativeAvailable: jest.fn(),
      availability: jest.fn(),
      isSaved: jest.fn(),
      save: jest.fn(),
      read: jest.fn(),
      remove: jest.fn()
   };
   const auth = {
      start: jest.fn(),
      challenge: jest.fn(),
      hasVerifiedSession: jest.fn()
   };
   let locale = 'fa';
   const verification = { check: jest.fn() };

   beforeEach(() => {
      jest.resetAllMocks();
      locale = 'fa';
      native.isNativeAvailable.mockReturnValue(true);
      native.availability.mockResolvedValue({
         isAvailable: true,
         strongBiometryIsAvailable: true,
         biometryType: 2
      });
      native.isSaved.mockResolvedValue(true);
      native.save.mockResolvedValue(undefined);
      native.read.mockResolvedValue({
         username: 'portal-user',
         password: 'StrongPass123!'
      });
      native.remove.mockResolvedValue(undefined);
      auth.start.mockResolvedValue(undefined);
      auth.hasVerifiedSession.mockResolvedValue(true);
      verification.check.mockResolvedValue(undefined);
      auth.challenge.mockReturnValue({
         username: 'portal-user',
         expiresIn: 120,
         otpLength: 5
      });

      TestBed.configureTestingModule({
         providers: [
            PortalBiometricService,
            {
               provide: CapacitorPortalBiometricAdapter,
               useValue: native
            },
            {
               provide: RuntimeConfigService,
               useValue: {
                  config: () => ({ tenantId: 'partner', locale })
               }
            },
            { provide: PortalAuthService, useValue: auth },
            {
               provide: PortalCredentialVerificationService,
               useValue: verification
            }
         ]
      });
   });

   it('reports only native, enrolled strong biometrics with saved credentials', async () => {
      const service = TestBed.inject(PortalBiometricService);

      await expect(service.status()).resolves.toEqual({
         available: true,
         enrolled: true,
         credentialSaved: true,
         method: 'face'
      });
      expect(native.isSaved).toHaveBeenCalledWith('metabase.portal:partner');
   });

   it('uses the selected English portal language for the native prompt', async () => {
      locale = 'en';
      await TestBed.inject(PortalBiometricService).login();
      expect(native.read).toHaveBeenCalledWith('metabase.portal:partner', {
         title: 'Biometric sign-in',
         reason: 'Verify your identity to continue signing in',
         cancel: 'Cancel'
      });
   });

   it('never calls the plugin in a browser', async () => {
      native.isNativeAvailable.mockReturnValue(false);
      const service = TestBed.inject(PortalBiometricService);

      await expect(service.status()).resolves.toEqual({
         available: false,
         enrolled: false,
         credentialSaved: false,
         method: 'unknown'
      });
      expect(native.availability).not.toHaveBeenCalled();
   });

   it('does not advertise a biometric sensor that the operating system cannot use', async () => {
      native.availability.mockResolvedValue({
         isAvailable: false,
         strongBiometryIsAvailable: false,
         biometryType: 2
      });
      const service = TestBed.inject(PortalBiometricService);

      await expect(service.status()).resolves.toEqual({
         available: false,
         enrolled: false,
         credentialSaved: false,
         method: 'face'
      });
      expect(native.isSaved).not.toHaveBeenCalled();
   });

   it('unlocks credentials and starts the existing password plus OTP flow', async () => {
      const service = TestBed.inject(PortalBiometricService);

      await expect(service.login()).resolves.toEqual({
         status: 'otp_required',
         expiresIn: 120,
         otpLength: 5
      });
      expect(auth.start).toHaveBeenCalledWith('portal-user', 'StrongPass123!');
   });

   it('deletes stale credentials after the backend rejects the password', async () => {
      auth.start.mockRejectedValue(
         new PortalAuthError('auth.credentials_invalid')
      );
      const service = TestBed.inject(PortalBiometricService);

      await expect(service.login()).rejects.toMatchObject({
         code: 'auth.credentials_invalid'
      });
      expect(native.remove).toHaveBeenCalledWith('metabase.portal:partner');
   });

   it('rejects malformed credentials before secure storage', async () => {
      const service = TestBed.inject(PortalBiometricService);

      await expect(
         service.enable({ username: 'x', password: 'short' })
      ).rejects.toEqual(
         new PortalBiometricError('biometric_credentials_invalid')
      );
      expect(native.save).not.toHaveBeenCalled();
   });

   it('checks credentials before saving them in native secure storage', async () => {
      const service = TestBed.inject(PortalBiometricService);
      const credentials = {
         username: 'portal-user',
         password: 'StrongPass123!'
      };

      await expect(service.enable(credentials)).resolves.toEqual({
         enabled: true
      });

      expect(verification.check).toHaveBeenCalledWith(
         credentials.username,
         credentials.password
      );
      expect(auth.hasVerifiedSession).toHaveBeenCalledTimes(1);
      expect(auth.hasVerifiedSession.mock.invocationCallOrder[0]).toBeLessThan(
         verification.check.mock.invocationCallOrder[0]
      );
      expect(native.save).toHaveBeenCalledWith(
         'metabase.portal:partner',
         credentials,
         {
            title: 'ورود بیومتریک',
            reason: 'برای ادامه ورود، هویت خود را تأیید کنید',
            cancel: 'انصراف'
         }
      );
      expect(verification.check.mock.invocationCallOrder[0]).toBeLessThan(
         native.save.mock.invocationCallOrder[0]
      );
   });

   it('does not save credentials rejected by Metapod', async () => {
      verification.check.mockRejectedValue(
         new PortalAuthError('auth.credentials_invalid')
      );
      const service = TestBed.inject(PortalBiometricService);

      await expect(
         service.enable({
            username: 'portal-user',
            password: 'WrongPassword1!'
         })
      ).rejects.toMatchObject({ code: 'auth.credentials_invalid' });
      expect(native.save).not.toHaveBeenCalled();
   });

   it('does not save credentials without a server-verified session', async () => {
      auth.hasVerifiedSession.mockResolvedValue(false);
      const service = TestBed.inject(PortalBiometricService);

      await expect(
         service.enable({
            username: 'portal-user',
            password: 'StrongPass123!'
         })
      ).rejects.toEqual(new PortalBiometricError('biometric_session_required'));
      expect(verification.check).not.toHaveBeenCalled();
      expect(native.save).not.toHaveBeenCalled();
   });

   it('shows the native biometric prompt in Persian', async () => {
      const service = TestBed.inject(PortalBiometricService);

      await service.login();

      expect(native.read).toHaveBeenCalledWith('metabase.portal:partner', {
         title: 'ورود بیومتریک',
         reason: 'برای ادامه ورود، هویت خود را تأیید کنید',
         cancel: 'انصراف'
      });
   });
});
