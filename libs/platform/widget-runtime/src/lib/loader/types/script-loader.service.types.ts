/** The parts of Capacitor's global bridge this file relies on. */
export interface CapacitorBridge {
   isNativePlatform?(): boolean;
   getPlatform(): string;
}

/** Result returned after a script load attempt. */
export interface ScriptLoadResult {
   url: string;
   success: boolean;
   error?: string;
}
