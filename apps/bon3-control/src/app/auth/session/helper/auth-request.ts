import type { AuthRequest } from '../types/auth-request.types';
import type { Request } from 'express';

export function clientIp(
   req: Pick<Request, 'ip' | 'socket'>
): string | undefined {
   return req.ip || req.socket.remoteAddress;
}

/** A bearer header wins over the access cookie. */
export function appAccessToken(req: AuthRequest): string | undefined {
   return (
      (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') ||
      req.cookies?.b3_access
   );
}
