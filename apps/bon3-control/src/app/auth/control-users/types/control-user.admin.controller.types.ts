import { type Request } from 'express';
import { type AuthClaims } from '@bon3/control-contracts';

export type ControlRequest = Request & { user?: AuthClaims };
