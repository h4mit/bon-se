export type WidgetBiometricMethod =
   'face' | 'fingerprint' | 'iris' | 'multiple' | 'unknown';

export interface WidgetBiometricStatus {
   available: boolean;
   enrolled: boolean;
   credentialSaved: boolean;
   method: WidgetBiometricMethod;
}

export interface WidgetBiometricEnableRequest {
   username: string;
   password: string;
}

export interface WidgetBiometricEnableResponse {
   enabled: true;
}

export interface WidgetBiometricLoginResponse {
   status: 'otp_required';
   expiresIn: number;
   otpLength: number;
}

export interface WidgetBiometricForgetResponse {
   forgotten: true;
}
