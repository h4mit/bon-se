import type { Request } from 'express';

export type PortalThemeRequest = Omit<Request, 'cookies'> & {
   cookies?: { mb_session?: string };
   user?: { authSource?: string };
};
