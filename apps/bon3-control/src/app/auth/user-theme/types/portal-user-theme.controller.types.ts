import type { Request } from 'express';

export type PortalThemeRequest = Omit<Request, 'cookies'> & {
   cookies?: { b3_session?: string };
   user?: { authSource?: string };
};
