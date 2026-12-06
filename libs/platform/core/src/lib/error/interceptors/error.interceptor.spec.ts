import '@angular/compiler';
import { HttpErrorResponse } from '@angular/common/http';
import { LocalizationService } from '../../i18n/services/localization.service';
import { RuntimeConfigService } from '../../runtime/services/runtime-config';
import { mapHttpError } from './error.interceptor';

describe('mapHttpError', () => {
   const i18n = { t: (key: string) => key } as LocalizationService;
   const runtime = {
      config: () => ({ locale: 'fa' as const })
   } as unknown as RuntimeConfigService;

   it('uses a localized authentication error returned by the backend', () => {
      const upstreamError = new HttpErrorResponse({
         status: 401,
         error: {
            message: {
               fa: 'اطلاعات ورود معتبر نیست.',
               en: 'The credentials are invalid.'
            }
         }
      });
      expect(mapHttpError(upstreamError, i18n, runtime)).toBe(
         'اطلاعات ورود معتبر نیست.'
      );
   });

   it('uses errorDetail.message from a legacy business error', () => {
      const upstreamError = new HttpErrorResponse({
         status: 200,
         error: {
            inputArguments: null,
            response: null,
            responseCode: 1,
            errorDetail: {
               message: 'بانکی با این پیش شماره کارت یافت نشد.',
               stackTrace: null,
               code: null,
               exceptionCode: 'NOT_FOUND'
            }
         }
      });

      expect(mapHttpError(upstreamError, i18n, runtime)).toBe(
         'بانکی با این پیش شماره کارت یافت نشد.'
      );
   });

   it('uses error from a Go/Fiber error response', () => {
      const upstreamError = new HttpErrorResponse({
         status: 500,
         error: {
            success: false,
            requestId: 'request-id',
            error: 'خطای داخلی سرویس',
            code: 500,
            data: null
         }
      });

      expect(mapHttpError(upstreamError, i18n, runtime)).toBe(
         'خطای داخلی سرویس'
      );
   });
});
