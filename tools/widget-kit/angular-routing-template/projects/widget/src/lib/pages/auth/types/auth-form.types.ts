export type AuthScreen =
   | 'intro'
   | 'login'
   | 'otp'
   | 'register'
   | 'registrationOtp'
   | 'forgot-password'
   | 'resetOtp'
   | 'resetPassword'
   | 'firstPassword'
   | 'session'
   | 'signedIn';

export interface AuthField {
   name: string;
   label: string;
   type: 'text' | 'password' | 'tel';
   autocomplete: string;
   min: number;
   max: number;
   pattern?: string;
   numeric?: boolean;
}
