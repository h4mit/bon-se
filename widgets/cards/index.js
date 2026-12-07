import { createApp, h, onScopeDispose, ref } from 'vue';
import { requestBank, words } from '../shared/format';
import { defineWidget } from '../shared/widget';
import { useBankList } from '../shared/vue-resource';
import css from './cards.css';

defineWidget('bon3-bank-cards', css, (container, host, locale) => {
   const app = createApp({
      setup() {
         const t = (fa, en) => words(locale, fa, en);
         const resource = useBankList(host, '/cards', 'cards', locale);
         const selection = ref('');
         const pending = ref(false);
         const status = ref('');
         let mounted = true;
         onScopeDispose(() => {
            mounted = false;
         });
         async function toggle(card) {
            if (!pending.value) {
               pending.value = true;
               status.value = '';
               try {
                  const response = await requestBank(
                     host,
                     '/cards/' + encodeURIComponent(card.id),
                     'PATCH',
                     { frozen: !card.frozen }
                  );
                  if (mounted) {
                     resource.items.value = resource.items.value.map(item =>
                        item.id === card.id ? response.card : item
                     );
                     status.value = response.card.frozen
                        ? t('کارت موقتاً مسدود شد.', 'Card frozen.')
                        : t('کارت فعال شد.', 'Card unfrozen.');
                  }
               } catch {
                  if (mounted)
                     status.value = t(
                        'تغییر وضعیت کارت ناموفق بود. دوباره تلاش کنید.',
                        'Could not change the card status. Try again.'
                     );
               } finally {
                  if (mounted) pending.value = false;
               }
            }
         }
         function panel(cards) {
            const card =
               cards.find(item => item.id === selection.value) ?? cards[0];
            return [
               cards.length > 1
                  ? h('label', [
                       t('انتخاب کارت', 'Choose card'),
                       h(
                          'select',
                          {
                             value: card.id,
                             disabled: pending.value,
                             onChange: event => {
                                selection.value = event.target.value;
                                status.value = '';
                             }
                          },
                          cards.map(item =>
                             h(
                                'option',
                                { value: item.id },
                                item.title + ' · ' + item.last4
                             )
                          )
                       )
                    ])
                  : null,
               h('div', { class: ['plastic', { frozen: card.frozen }] }, [
                  h('strong', card.title),
                  h('i', { class: 'chip', 'aria-hidden': 'true' }),
                  h(
                     'bdi',
                     {
                        dir: 'ltr',
                        class: 'pan',
                        'aria-label':
                           t('چهار رقم آخر کارت ', 'Card ending in ') +
                           card.last4
                     },
                     [
                        h('span', { class: 'extended-mask' }, '•••• •••• '),
                        '•••• ' + card.last4
                     ]
                  )
               ]),
               h('div', { class: 'controls' }, [
                  h(
                     'span',
                     { class: ['state', { frozen: card.frozen }] },
                     card.frozen
                        ? t('موقتاً مسدود', 'Frozen')
                        : t('کارت فعال', 'Active card')
                  ),
                  h(
                     'button',
                     { disabled: pending.value, onClick: () => toggle(card) },
                     pending.value
                        ? t('در حال ثبت…', 'Saving…')
                        : card.frozen
                          ? t('فعال‌سازی کارت', 'Unfreeze card')
                          : t('مسدودسازی موقت', 'Freeze card')
                  )
               ]),
               h('p', { class: 'feedback', role: 'status' }, status.value)
            ];
         }
         return () =>
            h('section', { class: 'panel', 'aria-labelledby': 'cards-title' }, [
               h('h2', { id: 'cards-title' }, t('کارت‌های من', 'My cards')),
               resource.render(
                  panel,
                  t(
                     'کارتی برای این حساب ثبت نشده است.',
                     'No cards on this account.'
                  )
               )
            ]);
      }
   });
   app.mount(container);
   return () => app.unmount();
});
