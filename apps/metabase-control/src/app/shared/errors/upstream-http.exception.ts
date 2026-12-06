import { HttpException } from '@nestjs/common';
import type {
   ApiErrorResponse,
   ApiResponseMeta,
   LocalizedMessage
} from '@metabase-workspace/control/contracts';
import type { UpstreamErrorCode } from './types/safe-upstream-error.types';

export class UpstreamHttpException extends HttpException {
   constructor(
      status: number,
      readonly fallbackCode: string,
      readonly upstreamCode: UpstreamErrorCode | undefined,
      readonly upstreamMessage: LocalizedMessage | undefined,
      readonly upstreamDetails: Record<string, unknown>
   ) {
      super({ code: fallbackCode, details: upstreamDetails }, status);
   }

   toApiResponse(
      statusCode: number,
      meta: ApiResponseMeta,
      fallbackMessage: LocalizedMessage
   ): ApiErrorResponse {
      return {
         success: false,
         statusCode,
         code: this.upstreamCode ?? this.fallbackCode,
         message: this.upstreamMessage ?? fallbackMessage,
         details: this.upstreamDetails,
         meta
      };
   }
}
