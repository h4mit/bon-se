import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { category, requestBank, words } from '../shared/format';
import { TransactionRow } from './transaction-row';
import { defineWidget } from '../shared/widget';
import css from './activity.css';

function Activity({ host, locale }) {
   const [records, setRecords] = useState(null);
   const [failed, setFailed] = useState(false);
   const [attempt, retry] = useState(0);
   const [filter, setFilter] = useState('all');
   const [search, setSearch] = useState('');
   const t = (fa, en) => words(locale, fa, en);
   useEffect(() => {
      let active = true;
      setFailed(false);
      requestBank(host, '/transactions')
         .then(({ transactions }) => {
            if (active) setRecords(transactions);
         })
         .catch(() => {
            if (active) setFailed(true);
         });
      return () => {
         active = false;
      };
   }, [host, attempt]);
   const options = [
      ['all', t('همه', 'All')],
      ['in', t('واریز', 'Credits')],
      ['out', t('برداشت', 'Debits')]
   ];
   const term = search.trim().toLocaleLowerCase();
   const matches = (records ?? []).filter(
      item =>
         (filter === 'all' ||
            (filter === 'in' ? item.amount > 0 : item.amount < 0)) &&
         (item.title + ' ' + category(item.category, locale))
            .toLocaleLowerCase()
            .includes(term)
   );
   return (
      <section className="panel" aria-labelledby="activity-title">
         <h2 id="activity-title">{t('گردش حساب', 'Transactions')}</h2>
         <div className="toolbar">
            <div
               role="group"
               aria-label={t('نوع تراکنش', 'Transaction type')}
               className="tabs"
            >
               {options.map(([value, label]) => (
                  <button
                     key={value}
                     aria-pressed={filter === value}
                     onClick={() => setFilter(value)}
                  >
                     {label}
                  </button>
               ))}
            </div>
            <label className="search">
               <svg aria-hidden="true" viewBox="0 0 24 24">
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="m16 16 4.5 4.5" />
               </svg>
               <input
                  type="search"
                  value={search}
                  aria-label={t('جست‌وجوی تراکنش', 'Search transactions')}
                  placeholder={t('جست‌وجوی تراکنش', 'Search transactions')}
                  onChange={event => setSearch(event.target.value)}
               />
            </label>
         </div>
         {failed ? (
            <>
               <p className="notice" role="alert">
                  {t(
                     'تراکنش‌ها بارگیری نشدند.',
                     'Transactions could not be loaded.'
                  )}
               </p>
               <button className="retry" onClick={() => retry(attempt + 1)}>
                  {t('تلاش دوباره', 'Try again')}
               </button>
            </>
         ) : !records ? (
            <p className="notice" role="status">
               {t('در حال دریافت تراکنش‌ها…', 'Loading transactions…')}
            </p>
         ) : !matches.length ? (
            <p className="notice" role="status">
               {t('تراکنشی یافت نشد.', 'No matching transactions.')}
            </p>
         ) : (
            <ul className="rows">
               {matches.map(item => (
                  <TransactionRow key={item.id} item={item} locale={locale} />
               ))}
            </ul>
         )}
      </section>
   );
}

defineWidget('bon3-bank-activity', css, (container, host, locale) => {
   const root = createRoot(container);
   root.render(<Activity host={host} locale={locale} />);
   return () => root.unmount();
});
