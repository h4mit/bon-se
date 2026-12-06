import type { Request } from 'express';
import type { AuthClaims } from '@metabase-workspace/control/contracts';

export type AuthenticatedRequest = Request & { user?: AuthClaims };
