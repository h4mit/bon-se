import {
   CallHandler,
   ExecutionContext,
   Injectable,
   NestInterceptor
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { Request, Response } from 'express';
import { AsyncLogService } from '../service/async-log.service';

@Injectable()
export class HttpLogInterceptor implements NestInterceptor {
   constructor(private readonly logs: AsyncLogService) {}

   intercept(
      context: ExecutionContext,
      next: CallHandler
   ): Observable<unknown> {
      const req = context
         .switchToHttp()
         .getRequest<Request & { user?: { username?: string } }>();
      const res = context.switchToHttp().getResponse<Response>();
      const startedAt = Date.now();
      return next.handle().pipe(
         tap(() => {
            this.logs.enqueue({
               type: 'http',
               level: 'info',
               at: new Date().toISOString(),
               message: 'request.completed',
               portal: String(req.params.portalName ?? ''),
               lang: String(req.params.lang ?? ''),
               path: req.path,
               method: req.method,
               status: res.statusCode,
               user: req.user?.username,
               payload: { durationMs: Date.now() - startedAt }
            });
         })
      );
   }
}
