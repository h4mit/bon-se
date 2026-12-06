import type { Request } from 'express';
import type { AuthClaims } from '@bon3/control-contracts';
import type { AuthCookies } from './auth-cookie.service.types';

export type AuthRequest = Omit<Request, 'cookies'> & {
   cookies?: AuthCookies;
   user?: AuthClaims;
};
