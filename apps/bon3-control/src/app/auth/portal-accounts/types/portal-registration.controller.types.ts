import { type Request } from 'express';
import type { AuthCookies } from '../../session/types/auth-cookie.service.types';

export type RegistrationRequest = Omit<Request, 'cookies'> & {
   cookies?: AuthCookies;
};
