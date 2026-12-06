import { type PortalAuthWidgetRelease } from '@metabase-workspace/control/contracts';

export interface PortalAuthPresentation {
   locale: string;
   displayName: string;
   authenticationRequired: boolean;
   introEnabled: boolean;
   loginEnabled: boolean;
   registrationEnabled: boolean;
   otpEnabled: boolean;
   passwordResetEnabled: boolean;
   widget: PortalAuthWidgetRelease | null;
}

export interface AuthConfigResponse {
   locale?: string;
   displayName?: string;
   authenticationRequired?: boolean;
   introEnabled?: boolean;
   loginEnabled?: boolean;
   registrationEnabled?: boolean;
   otpEnabled?: boolean;
   passwordResetEnabled?: boolean;
   widget?: PortalAuthWidgetRelease | null;
}

export interface AuthConfigEnvelope {
   data?: AuthConfigResponse;
}

export type PortalAuthConfigStatus =
   'idle' | 'loading' | 'ready' | 'not_found' | 'unavailable';
