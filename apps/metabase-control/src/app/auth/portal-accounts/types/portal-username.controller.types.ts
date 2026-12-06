import type { Request } from 'express';
import type { AuthCookies } from '../../session/types/auth-cookie.service.types';

export type UsernameForgotRequest = Omit<Request, 'cookies'> & {
   cookies?: AuthCookies;
};

export interface UsernameForgotResponse {
   expiresIn: number;
   otpLength: number;
   resendAfter: number;
}
