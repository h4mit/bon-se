import { type AuthClaims } from '@bon3/control-contracts';

export interface ControlAuthentication {
   claims: AuthClaims;
   mustChangePassword: boolean;
}
