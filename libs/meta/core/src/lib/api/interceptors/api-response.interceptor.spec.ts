import {
   isSuccessfulBody,
   resolveSuccessMessage
} from '../../utils/success-response-message';

describe('resolveSuccessMessage', () => {
   it('uses a custom string message from the response payload', () => {
      expect(resolveSuccessMessage({ message: 'انتقال انجام شد.' }, 'fa')).toBe(
         'انتقال انجام شد.'
      );
   });

   it('prefers a custom data message over the generic envelope message', () => {
      expect(
         resolveSuccessMessage(
            {
               success: true,
               statusCode: 200,
               message: {
                  fa: 'عملیات با موفقیت انجام شد.',
                  en: 'Operation completed successfully.'
               },
               data: { message: 'Transfer completed.' }
            },
            'en'
         )
      ).toBe('Transfer completed.');
   });

   it('selects the current locale from a localized response message', () => {
      expect(
         resolveSuccessMessage(
            { message: { fa: 'ذخیره شد.', en: 'Saved.' } },
            'fa'
         )
      ).toBe('ذخیره شد.');
   });

   it('uses the localized default when the response has no message', () => {
      expect(resolveSuccessMessage(null, 'fa')).toBe(
         'عملیات با موفقیت انجام شد.'
      );
      expect(resolveSuccessMessage({}, 'en')).toBe(
         'Operation completed successfully.'
      );
   });

   it('does not classify an explicit unsuccessful 200 payload as successful', () => {
      expect(isSuccessfulBody({ success: false })).toBe(false);
      expect(isSuccessfulBody({ success: true })).toBe(true);
      expect(isSuccessfulBody({})).toBe(true);
   });

   it('does not classify a legacy errorDetail payload as successful', () => {
      expect(
         isSuccessfulBody({
            responseCode: 1,
            errorDetail: { message: 'بانک یافت نشد.' }
         })
      ).toBe(false);
   });

   it('classifies all supported success envelope variants correctly', () => {
      expect(isSuccessfulBody({ responseCode: 0, response: {} })).toBe(true);
      expect(
         isSuccessfulBody({
            responseCode: 0,
            response: {},
            errorDetail: { message: 'metadata from a previous operation' }
         })
      ).toBe(true);
      expect(isSuccessfulBody({ responseCode: 1, errorDetail: null })).toBe(
         false
      );
      expect(isSuccessfulBody({ success: false, error: 'failed' })).toBe(false);
      expect(isSuccessfulBody({ success: true, data: {} })).toBe(true);
   });
});
