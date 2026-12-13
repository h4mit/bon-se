import { copy } from './copy.js';

const variants = {
   'bon3-neo': {
      mark: 'NEO',
      fa: {
         bank: 'نئو بن سه',
         motto: 'بانکداری روزمره و پس‌انداز هدفمند',
         registerHelp:
            'برای ساخت پاکت پس‌انداز و دیدن گردش حساب، حساب دمو بسازید.'
      },
      en: {
         bank: 'Bon3 Neo',
         motto: 'Everyday banking and savings goals',
         registerHelp:
            'Create a demo account to track your cash flow and start a savings pocket.'
      }
   },
   'bon3-onyx': {
      mark: 'ONYX',
      fa: {
         bank: 'باشگاه اونیکس',
         motto: 'بانکداری خصوصی بن سه',
         loginTitle: 'ورود اعضای باشگاه',
         loginHelp:
            'با حساب عضو باشگاه وارد شوید تا امتیازها و مزایای اختصاصی خود را ببینید.',
         submit: 'ورود به باشگاه'
      },
      en: {
         bank: 'Onyx Club',
         motto: 'Bon3 Private Banking',
         loginTitle: 'Member sign in',
         loginHelp:
            'Sign in with your club account to see your points and member privileges.',
         submit: 'Enter the club'
      }
   }
};
export function authCopy(locale, portalName) {
   const variant = variants[portalName];
   return variant
      ? { ...copy[locale], ...variant[locale], mark: variant.mark }
      : copy[locale];
}
