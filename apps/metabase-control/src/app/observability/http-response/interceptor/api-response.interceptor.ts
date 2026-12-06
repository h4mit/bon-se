import {
   CallHandler,
   ExecutionContext,
   Injectable,
   NestInterceptor
} from '@nestjs/common';
import { Request, Response } from 'express';
import { map, Observable } from 'rxjs';
import { buildSuccessResponse } from '../helper/api-response';

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
   intercept(
      context: ExecutionContext,
      next: CallHandler
   ): Observable<unknown> {
      const http = context.switchToHttp();
      const req = http.getRequest<Request>();
      const res = http.getResponse<Response>();

      return next
         .handle()
         .pipe(
            map(data => buildSuccessResponse(req, res.statusCode, data ?? null))
         );
   }
}
