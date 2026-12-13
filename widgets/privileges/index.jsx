import { useState } from 'react';
import { number, requestBank } from '../shared/format';
import {
   defineResourceWidget,
   privilegeUpdated
} from '../shared/resource-panel';
import css from './privileges.css';

const serviceNames = {
   lounge: ['سالن اختصاصی فرودگاه', 'Airport lounge'],
   concierge: ['کنسیرژ شخصی', 'Private concierge'],
   dining: ['تجربهٔ رستوران', 'Dining experience']
};

function Privileges({ host, locale, data, update, t }) {
   const [choice, select] = useState('');
   const [pending, setPending] = useState(false);
   const [feedback, setFeedback] = useState('');
   async function redeem(id) {
      if (!pending) {
         setPending(true);
         setFeedback('');
         try {
            const result = await requestBank(
               host,
               '/privileges/' + encodeURIComponent(id),
               'POST',
               {}
            );
            update(result);
            select('');
            setFeedback(
               t(
                  'مزیت برای حساب آزمایشی شما ثبت شد.',
                  'Benefit redeemed for your demo account.'
               )
            );
            document.dispatchEvent(new Event(privilegeUpdated));
         } catch {
            setFeedback(
               t(
                  'دریافت مزیت ناموفق بود. دوباره تلاش کنید.',
                  'Could not redeem this benefit. Try again.'
               )
            );
            await requestBank(host, '/privileges').then(update, () => {});
         } finally {
            setPending(false);
         }
      }
   }
   return (
      <>
         <div className="balance">
            <span>{t('امتیاز شما', 'Your points')}</span>{' '}
            <bdi>{number(data.points, locale)}</bdi>
         </div>
         <ul>
            {data.privileges.map(item => {
               const name = serviceNames[item.kind]
                  ? t(...serviceNames[item.kind])
                  : item.kind;
               const selected = choice === item.id;
               const eligible = !item.redeemed && item.cost <= data.points;
               return (
                  <li key={item.id}>
                     <div className="offer">
                        <span
                           className={'sign ' + item.kind}
                           aria-hidden="true"
                        />
                        <div>
                           <strong>{name}</strong>
                           <p>
                              {number(item.cost, locale)}{' '}
                              {t('امتیاز', 'points')}
                           </p>
                        </div>
                        {!eligible ? (
                           <span className="state">
                              {item.redeemed
                                 ? t('دریافت شده', 'Redeemed')
                                 : t('امتیاز ناکافی', 'More points needed')}
                           </span>
                        ) : (
                           !selected && (
                              <button
                                 disabled={pending}
                                 aria-label={t('انتخاب ', 'Choose ') + name}
                                 onClick={() => {
                                    select(item.id);
                                    setFeedback('');
                                 }}
                              >
                                 {t('انتخاب', 'Choose')}
                              </button>
                           )
                        )}
                     </div>
                     {eligible && selected && (
                        <div className="confirm">
                           <button
                              className="primary"
                              disabled={pending}
                              onClick={() => redeem(item.id)}
                           >
                              {t('تأیید دریافت', 'Confirm redemption')}
                           </button>
                           <button
                              disabled={pending}
                              onClick={() => select('')}
                           >
                              {t('انصراف', 'Cancel')}
                           </button>
                        </div>
                     )}
                  </li>
               );
            })}
         </ul>
         {!data.privileges.length && (
            <p className="notice">
               {t('مزیتی در دسترس نیست.', 'No benefits available.')}
            </p>
         )}
         <p className="feedback" role="status">
            {feedback}
         </p>
      </>
   );
}

defineResourceWidget(
   'privileges',
   css,
   ['امتیازهای ویژه', 'Club privileges'],
   Privileges
);
