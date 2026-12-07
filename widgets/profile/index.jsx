import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { defineWidget } from '../shared/widget';
import { requestBank, words } from '../shared/format';
import css from './profile.css';

function Profile({ host, locale, navigate }) {
   const [person, setPerson] = useState(null);
   const [error, setError] = useState(false);
   const [busy, setBusy] = useState(false);
   const [attempt, retry] = useState(0);
   const t = (fa, en) => words(locale, fa, en);
   useEffect(() => {
      let mounted = true;
      setError(false);
      requestBank(host, '/profile')
         .then(data => {
            if (mounted) setPerson(data);
         })
         .catch(() => {
            if (mounted) setError(true);
         });
      return () => {
         mounted = false;
      };
   }, [host, attempt]);
   async function logout() {
      setBusy(true);
      try {
         await requestBank(host, '/sign-out', 'POST', {});
         navigate();
      } catch {
         setBusy(false);
         setError(true);
      }
   }
   return (
      <section className="panel" aria-labelledby="profile-title">
         <h2 id="profile-title">{t('حساب کاربری', 'Profile')}</h2>
         {person && (
            <dl>
               <dt>{t('نام', 'Name')}</dt>
               <dd>{person.name}</dd>
               <dt>{t('شماره موبایل', 'Mobile number')}</dt>
               <dd>
                  <bdi dir="ltr">{person.phone}</bdi>
               </dd>
            </dl>
         )}
         {!person && !error && (
            <p role="status">
               {t('در حال دریافت اطلاعات…', 'Loading profile…')}
            </p>
         )}
         {error && (
            <p role="alert">
               {t(
                  'درخواست انجام نشد. دوباره تلاش کنید.',
                  'The request failed. Please try again.'
               )}
            </p>
         )}
         {person ? (
            <button type="button" disabled={busy} onClick={logout}>
               {t('خروج از حساب', 'Sign out')}
            </button>
         ) : (
            error && (
               <button
                  className="retry"
                  type="button"
                  onClick={() => retry(attempt + 1)}
               >
                  {t('تلاش دوباره', 'Try again')}
               </button>
            )
         )}
      </section>
   );
}
defineWidget('bon3-bank-profile', css, (container, host, locale) => {
   const root = createRoot(container);
   const navigate = () =>
      container.dispatchEvent(
         new CustomEvent('widget-event', {
            detail: { type: 'navigate', route: 'login' },
            bubbles: true,
            composed: true
         })
      );
   root.render(<Profile host={host} locale={locale} navigate={navigate} />);
   return () => root.unmount();
});
