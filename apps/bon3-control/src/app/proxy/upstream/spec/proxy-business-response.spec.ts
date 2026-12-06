import { normalizeProxyBusinessError } from '../helper/proxy-business-response';

function normalize(
   body: unknown,
   headerRequestId: string | null = 'upstream-request-1'
) {
   return normalizeProxyBusinessError({
      body: Buffer.from(JSON.stringify(body)),
      contentType: 'application/json',
      upstreamStatus: 200,
      path: '/api/payments/v1/example',
      method: 'POST',
      requestId: 'control-request-1',
      ...(headerRequestId ? { upstreamRequestId: headerRequestId } : {})
   });
}

describe('normalizeProxyBusinessError', () => {
   it('preserves legacy errorDetail message and exception code', () => {
      expect(
         normalize({
            inputArguments: null,
            responseCode: 1,
            response: null,
            errorDetail: {
               message: 'کارت معتبر نیست.',
               stackTrace: null,
               code: null,
               exceptionCode: 'CARD_INVALID'
            }
         })
      ).toMatchObject({
         code: 'CARD_INVALID',
         message: {
            fa: 'کارت معتبر نیست.',
            en: 'کارت معتبر نیست.'
         },
         details: {
            upstream: {
               code: 'CARD_INVALID',
               responseCode: 1,
               requestId: 'upstream-request-1'
            }
         }
      });
   });

   it('preserves success/error message and numeric code', () => {
      expect(
         normalize(
            {
               requestId: 'service-request-2',
               data: null,
               error: 'سرویس در دسترس نیست.',
               success: false,
               code: 503
            },
            null
         )
      ).toMatchObject({
         code: 503,
         message: {
            fa: 'سرویس در دسترس نیست.',
            en: 'سرویس در دسترس نیست.'
         },
         details: { upstream: { requestId: 'service-request-2' } }
      });
   });

   it('preserves a structured error code, localized message and field issues', () => {
      const result = normalize(
         {
            success: false,
            requestId: 'req_123',
            code: 400,
            data: null,
            error: {
               code: 'VALIDATION_ERROR',
               message: { en: 'Invalid request', fa: 'درخواست نامعتبر است' },
               details: [
                  {
                     path: 'subject',
                     code: 'too_small',
                     message: {
                        en: 'Subject is required',
                        fa: 'موضوع الزامی است'
                     }
                  },
                  { code: 'missing_path' },
                  'not an issue'
               ]
            }
         },
         null
      );
      expect(result).toMatchObject({
         code: 'VALIDATION_ERROR',
         message: { fa: 'درخواست نامعتبر است', en: 'Invalid request' },
         details: {
            upstream: {
               code: 'VALIDATION_ERROR',
               requestId: 'req_123',
               validation: [
                  {
                     path: 'subject',
                     code: 'too_small',
                     message: {
                        en: 'Subject is required',
                        fa: 'موضوع الزامی است'
                     }
                  }
               ]
            }
         }
      });
      expect(result?.details.upstream.validation).toHaveLength(1);
   });

   it('keeps a structured conflict code without details', () => {
      expect(
         normalize({
            success: false,
            error: {
               code: 'TICKET_STATE_CONFLICT',
               message: { en: 'Ticket is closed' }
            }
         })
      ).toMatchObject({
         code: 'TICKET_STATE_CONFLICT',
         message: { fa: 'Ticket is closed', en: 'Ticket is closed' }
      });
   });

   it('uses a Control fallback only when upstream has no error message or code', () => {
      expect(normalize({ success: false, data: null })).toMatchObject({
         code: 'proxy_business_error',
         message: {
            fa: 'سرویس مقصد پیام خطای معتبری ارسال نکرد.'
         }
      });
   });
});
