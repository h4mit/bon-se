import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestBank, words } from './format';
import { defineWidget } from './widget';

export const privilegeUpdated = 'bon3-demo:privilege-redeemed';

function ResourcePanel({
   host,
   locale,
   widgetKey,
   title,
   Content,
   refreshEvent
}) {
   const [data, setData] = useState(null);
   const [failed, setFailed] = useState(false);
   const [attempt, setAttempt] = useState(0);
   const t = (fa, en) => words(locale, fa, en);
   useEffect(() => {
      let active = true;
      setFailed(false);
      requestBank(host, '/' + widgetKey).then(
         result => {
            if (active) setData(result);
         },
         () => {
            if (active) setFailed(true);
         }
      );
      return () => {
         active = false;
      };
   }, [host, widgetKey, attempt]);
   useEffect(() => {
      if (refreshEvent) {
         const refresh = () => setAttempt(n => n + 1);
         document.addEventListener(refreshEvent, refresh);
         return () => document.removeEventListener(refreshEvent, refresh);
      }
      return undefined;
   }, [refreshEvent]);
   return (
      <section className="panel" aria-labelledby="title">
         <h2 id="title">{t(...title)}</h2>
         {failed ? (
            <div className="notice" role="alert">
               <p>
                  {t(
                     'دریافت اطلاعات ناموفق بود.',
                     'Could not load your information.'
                  )}
               </p>
               <button className="retry" onClick={() => setAttempt(n => n + 1)}>
                  {t('تلاش دوباره', 'Try again')}
               </button>
            </div>
         ) : data ? (
            <Content
               host={host}
               locale={locale}
               data={data}
               update={setData}
               t={t}
            />
         ) : (
            <p className="notice" role="status">
               {t('در حال دریافت اطلاعات…', 'Loading…')}
            </p>
         )}
      </section>
   );
}

export function defineResourceWidget(
   widgetKey,
   css,
   title,
   Content,
   refreshEvent
) {
   defineWidget('bon3-bank-' + widgetKey, css, (container, host, locale) => {
      const root = createRoot(container);
      root.render(
         <ResourcePanel
            {...{ host, locale, widgetKey, title, Content, refreshEvent }}
         />
      );
      return () => root.unmount();
   });
}
