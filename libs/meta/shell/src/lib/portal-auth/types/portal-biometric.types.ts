import type { WidgetBiometricMethod } from '@metabase-workspace/meta/widget-contracts';

export interface PortalBiometricNativeAvailability {
   isAvailable: boolean;
   strongBiometryIsAvailable: boolean;
   biometryType: number;
}

export interface PortalBiometricCredentials {
   username: string;
   password: string;
}

export interface PortalBiometricNativeAdapter {
   isNativeAvailable(): boolean;
   availability(): Promise<PortalBiometricNativeAvailability>;
   isSaved(server: string): Promise<boolean>;
   save(
      server: string,
      credentials: PortalBiometricCredentials,
      prompt: PortalBiometricPrompt
   ): Promise<void>;
   read(
      server: string,
      prompt: PortalBiometricPrompt
   ): Promise<PortalBiometricCredentials>;
   remove(server: string): Promise<void>;
}

export interface PortalBiometricPrompt {
   title: string;
   reason: string;
   cancel: string;
}

export interface PortalBiometricErrorShape {
   code?: unknown;
}

export interface PortalNativeBiometricPlugin {
   isAvailable(options: {
      useFallback: false;
   }): Promise<PortalBiometricNativeAvailability>;
   isCredentialsSaved(options: {
      server: string;
   }): Promise<{ isSaved: boolean }>;
   setCredentials(options: {
      server: string;
      username: string;
      password: string;
      accessControl: 1;
      authValidityDuration: 0;
      title: string;
      negativeButtonText: string;
   }): Promise<void>;
   getSecureCredentials(options: {
      server: string;
      reason: string;
      title: string;
      subtitle?: string;
      description: string;
      negativeButtonText: string;
   }): Promise<PortalBiometricCredentials>;
   deleteCredentials(options: { server: string }): Promise<void>;
}

export function biometricMethod(type: number): WidgetBiometricMethod {
   if (type === 2 || type === 4) return 'face';
   if (type === 1 || type === 3) return 'fingerprint';
   if (type === 5) return 'iris';
   if (type === 6) return 'multiple';
   return 'unknown';
}
