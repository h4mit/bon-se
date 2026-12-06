import type { Request } from 'express';

export type DiagnosticRequest = Pick<Request, 'headers' | 'query' | 'body'>;
