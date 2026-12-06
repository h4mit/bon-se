/**
 * Re-exports everything from the individual contract modules so that
 * consumers can import from a single entry point:
 *
 *   import { WidgetContext, RemoteWidgetRegistration } from '@bon3/widget-contracts';
 */
export * from '../constants/manifest';
export type {
   WidgetReleaseManifest,
   WidgetRuntimeRequirement
} from './manifest.types';
export * from './context';
export * from './registration';
export * from '../constants/events';
export * from '../constants/auth-session';
export type {
   WidgetAuthSessionAction,
   WidgetAuthSessionResponse
} from './auth-session.types';
export type {
   WidgetLoadState,
   WidgetReadyEvent,
   WidgetErrorEvent,
   WidgetNavigateEvent,
   WidgetHostEvent,
   WidgetIntent,
   WidgetServiceRequest,
   WidgetHostApi,
   WidgetActionBarBadgePayload
} from './events.types';
export * from '../constants/biometric';
export type {
   WidgetBiometricMethod,
   WidgetBiometricStatus,
   WidgetBiometricEnableRequest,
   WidgetBiometricEnableResponse,
   WidgetBiometricLoginResponse,
   WidgetBiometricForgetResponse
} from './biometric.types';
export * from '../constants/storage';
export type {
   WidgetStorageAction,
   WidgetStorageKey,
   WidgetStorageKeyRequest,
   WidgetStorageSetRequest,
   WidgetStorageValueResponse,
   WidgetStorageMutationResponse
} from './storage.types';
export * from '../policy/storage.policy';
export * from '../constants/theme';
export type {
   WidgetThemeMode,
   WidgetThemeModeSetRequest,
   WidgetThemeModeSetResponse,
   WidgetThemeSetRequest,
   WidgetThemeSetResponse
} from './theme.types';

export * from '../constants/communications';

export * from '../policy/communications.policy';
