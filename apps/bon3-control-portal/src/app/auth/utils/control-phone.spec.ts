import { CONTROL_MOBILE_PATTERN, controlPhoneNumber } from './control-phone';

describe('control phone input', () => {
   it.each(['09121234567', '۰۹۱۲۱۲۳۴۵۶۷', '٠٩١٢١٢٣٤٥٦٧', '۰9١2۱2٣4۵6٧'])(
      'sends the same canonical phone for %s',
      phone => {
         expect(phone).toMatch(CONTROL_MOBILE_PATTERN);
         expect(controlPhoneNumber(phone)).toBe('09121234567');
      }
   );

   it.each(['۰۲۱۲۱۲۳۴۵۶۷', '٠٩١٢١٢٣٤٥٦', '۰۹۱۲۱۲۳۴۵۶۷۸', '09abcd34567'])(
      'rejects malformed control phone %s',
      phone => expect(phone).not.toMatch(CONTROL_MOBILE_PATTERN)
   );
});
