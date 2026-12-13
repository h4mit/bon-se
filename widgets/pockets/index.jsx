import { useState } from 'react';
import { number, requestBank, rial } from '../shared/format';
import { defineResourceWidget } from '../shared/resource-panel';
import css from './pockets.css';
import { parseAmount, pocketName } from './pocket-format';

function Pockets({ host, locale, data, update, t }) {
   const [selected, select] = useState('');
   const [amount, setAmount] = useState('');
   const [pending, setPending] = useState(false);
   const [notice, setNotice] = useState('');
   const pocket =
      data.pockets.find(item => item.id === selected) ?? data.pockets[0];
   if (!pocket)
      return (
         <p className="notice">{t('هنوز پاکتی ندارید.', 'No pockets yet.')}</p>
      );
   const remaining = pocket.target - pocket.saved;
   const percent = Math.round((pocket.saved / pocket.target) * 100);
   async function contribute(event) {
      event.preventDefault();
      if (!pending) {
         const value = parseAmount(amount);
         if (!Number.isSafeInteger(value) || value <= 0 || value > remaining) {
            setNotice(
               t('مبلغ باید بین ۱ و ', 'Enter an amount between 1 and ') +
                  number(remaining, locale) +
                  ' ' +
                  rial(locale)
            );
         } else {
            setPending(true);
            setNotice('');
            try {
               const result = await requestBank(
                  host,
                  '/pockets/' + encodeURIComponent(pocket.id),
                  'PATCH',
                  { amount: value, expectedSaved: pocket.saved }
               );
               update(result);
               setAmount('');
               setNotice(t('مبلغ به پاکت اضافه شد.', 'Contribution added.'));
            } catch {
               setNotice(
                  t(
                     'موجودی پاکت را بررسی و دوباره تلاش کنید.',
                     'Check your pocket balance and try again.'
                  )
               );
               await requestBank(host, '/pockets').then(update, () =>
                  setNotice(
                     t(
                        'برای دریافت موجودی تازه، صفحه را بازخوانی کنید.',
                        'Reload to retrieve the latest balance.'
                     )
                  )
               );
            } finally {
               setPending(false);
            }
         }
      }
   }
   return (
      <>
         <label className="chooser">
            <span>{t('هدف', 'Goal')}</span>
            <select
               value={pocket.id}
               disabled={pending}
               onChange={e => {
                  select(e.target.value);
                  setAmount('');
                  setNotice('');
               }}
            >
               {data.pockets.map(item => (
                  <option key={item.id} value={item.id}>
                     {pocketName(item, t)}
                  </option>
               ))}
            </select>
         </label>
         <p className="saved">
            <bdi>{number(pocket.saved, locale)}</bdi>{' '}
            <small>{rial(locale)}</small>
         </p>
         <div className="track-label">
            <span>
               {t('از هدف', 'Target')}{' '}
               <bdi>{number(pocket.target, locale)}</bdi> {rial(locale)}
            </span>
            <strong>
               {new Intl.NumberFormat(locale, { style: 'percent' }).format(
                  percent / 100
               )}
            </strong>
         </div>
         <progress
            max={pocket.target}
            value={pocket.saved}
            aria-label={pocketName(pocket, t)}
         />
         {remaining > 0 ? (
            <form onSubmit={contribute}>
               <label htmlFor="amount">
                  {t('مبلغ پس‌انداز آزمایشی (ریال)', 'Demo contribution (IRR)')}
               </label>
               <div className="entry">
                  <input
                     id="amount"
                     inputMode="numeric"
                     dir="ltr"
                     value={amount}
                     disabled={pending}
                     autoComplete="off"
                     required
                     onChange={e => {
                        setAmount(e.target.value);
                        setNotice('');
                     }}
                  />
                  <button type="submit" disabled={pending}>
                     {t('افزودن به پاکت', 'Add to pocket')}
                  </button>
               </div>
            </form>
         ) : (
            <p className="complete">
               {t('هدف این پاکت تکمیل شد.', 'Goal reached.')}
            </p>
         )}
         <p className="feedback" role="status">
            {notice}
         </p>
      </>
   );
}

defineResourceWidget(
   'pockets',
   css,
   ['پاکت‌های پس‌انداز', 'Savings pockets'],
   Pockets
);
