import { Capacitor, registerPlugin } from '@capacitor/core';
import { Injectable } from '@angular/core';
import type {
   PortalBiometricCredentials,
   PortalBiometricNativeAdapter,
   PortalBiometricNativeAvailability,
   PortalBiometricPrompt,
   PortalNativeBiometricPlugin
} from '../types/portal-biometric.types';

const NativeBiometric =
   registerPlugin<PortalNativeBiometricPlugin>('NativeBiometric');
const BIOMETRY_CURRENT_SET = 1 as const;

@Injectable({ providedIn: 'root' })
export class CapacitorPortalBiometricAdapter implements PortalBiometricNativeAdapter {
   isNativeAvailable(): boolean {
      return (
         Capacitor.isNativePlatform() &&
         Capacitor.isPluginAvailable('NativeBiometric')
      );
   }

   async availability(): Promise<PortalBiometricNativeAvailability> {
      const result = await NativeBiometric.isAvailable({ useFallback: false });
      return {
         isAvailable: result.isAvailable,
         strongBiometryIsAvailable: result.strongBiometryIsAvailable,
         biometryType: result.biometryType
      };
   }

   async isSaved(server: string): Promise<boolean> {
      const result = await NativeBiometric.isCredentialsSaved({ server });
      return result.isSaved;
   }

   save(
      server: string,
      credentials: PortalBiometricCredentials,
      prompt: PortalBiometricPrompt
   ): Promise<void> {
      return NativeBiometric.setCredentials({
         server,
         username: credentials.username,
         password: credentials.password,
         accessControl: BIOMETRY_CURRENT_SET,
         authValidityDuration: 0,
         title: prompt.title,
         negativeButtonText: prompt.cancel
      });
   }

   read(
      server: string,
      prompt: PortalBiometricPrompt
   ): Promise<PortalBiometricCredentials> {
      return NativeBiometric.getSecureCredentials({
         server,
         reason: prompt.reason,
         title: prompt.title,
         description: prompt.reason,
         negativeButtonText: prompt.cancel
      });
   }

   remove(server: string): Promise<void> {
      return NativeBiometric.deleteCredentials({ server });
   }
}
