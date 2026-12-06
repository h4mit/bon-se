import {
   isBusinessErrorBody,
   resolveApiErrorMessage
} from './api-error-message';

describe('upstream API error messages', () => {
   it('uses the legacy errorDetail message unchanged', () => {
      const body = {
         inputArguments: null,
         response: null,
         responseCode: 1,
         errorDetail: {
            message: 'پیش‌شماره کارت معتبر نیست.',
            stackTrace: null,
            code: null,
            exceptionCode: 'NOT_FOUND'
         }
      };

      expect(isBusinessErrorBody(body)).toBe(true);
      expect(resolveApiErrorMessage(body, 'fa')).toBe(
         'پیش‌شماره کارت معتبر نیست.'
      );
   });

   it('uses the success/error contract message unchanged', () => {
      const body = {
         requestId: 'request-1',
         data: null,
         error: 'اطلاعات ورود معتبر نیست.',
         success: false,
         code: 400
      };

      expect(isBusinessErrorBody(body)).toBe(true);
      expect(resolveApiErrorMessage(body, 'fa')).toBe(
         'اطلاعات ورود معتبر نیست.'
      );
   });
});
