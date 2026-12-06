import { type AuthClaims } from '@metabase-workspace/control/contracts';

export interface ControlAuthentication {
   claims: AuthClaims;
   mustChangePassword: boolean;
}
