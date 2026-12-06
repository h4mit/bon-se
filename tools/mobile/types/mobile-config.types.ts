import type { CapacitorConfig } from '@capacitor/cli';

export interface NativeVersion {
   versionName: string;
   versionCode: number;
}

export interface MobileCapacitorConfig extends CapacitorConfig {
   android: NonNullable<CapacitorConfig['android']> & NativeVersion;
   ios: NonNullable<CapacitorConfig['ios']> & NativeVersion;
}
