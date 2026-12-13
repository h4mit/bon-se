import { createApp, h, ref } from 'vue';
import { number, rial, words } from '../shared/format';
import { defineWidget } from '../shared/widget';
import { useBankList } from '../shared/vue-resource';
import css from './pulse.css';

defineWidget('bon3-bank-pulse', css, (container, host, locale) => {
   const app = createApp({
      setup() {
         const t = (fa, en) => words(locale, fa, en);
         const resource = useBankList(host, '/pulse', 'days', locale);
         const mode = ref('debit');
         const periods = {
            credit: t('واریز', 'Money in'),
            debit: t('برداشت', 'Money out')
         };
         const periodDate = new Intl.DateTimeFormat(locale, {
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC'
         });
         const date = stamp => periodDate.format(new Date(stamp));
         function renderWeek(days) {
            const key = mode.value;
            const max = Math.max(1, ...days.map(day => day[key]));
            const total = days.reduce((sum, day) => sum + day[key], 0);
            const value = amount => number(amount, locale) + ' ' + rial(locale);
            const unitDate = new Intl.DateTimeFormat(locale, {
               day: 'numeric',
               timeZone: 'UTC'
            });
            return [
               h(
                  'div',
                  {
                     class: 'periods',
                     role: 'group',
                     'aria-label': t('نوع تراکنش', 'Transaction type')
                  },
                  Object.entries(periods).map(([id, label]) =>
                     h(
                        'button',
                        {
                           type: 'button',
                           'aria-pressed': id === key,
                           onClick: () => {
                              mode.value = id;
                           }
                        },
                        label
                     )
                  )
               ),
               h('p', { class: 'metric', 'aria-live': 'polite' }, [
                  h('bdi', number(total, locale)),
                  ' ',
                  h('small', rial(locale))
               ]),
               h('p', { class: 'range' }, [
                  h('time', { datetime: days[0].day }, date(days[0].day)),
                  ' – ',
                  h(
                     'time',
                     { datetime: days.at(-1).day },
                     date(days.at(-1).day)
                  )
               ]),
               h(
                  'ol',
                  { class: 'graph', 'aria-label': periods[key] },
                  days.map(day => {
                     const stamp = new Date(day.day + 'T12:00:00Z');
                     const description = date(stamp) + ' · ' + value(day[key]);
                     return h('li', { key: day.day, title: description }, [
                        h(
                           'span',
                           { class: 'column', 'aria-hidden': 'true' },
                           h('i', {
                              style: { height: (day[key] / max) * 100 + '%' }
                           })
                        ),
                        h(
                           'span',
                           { 'aria-hidden': 'true' },
                           unitDate.format(stamp)
                        ),
                        h('span', { class: 'sr-only' }, description)
                     ]);
                  })
               ),
               h('details', [
                  h('summary', t('ریز روزانه', 'Daily breakdown')),
                  h(
                     'dl',
                     days.map(day =>
                        h('div', { key: day.day }, [
                           h('dt', date(day.day)),
                           h('dd', [h('bdi', value(day[key]))])
                        ])
                     )
                  )
               ])
            ];
         }
         return () =>
            h('section', { class: 'panel', 'aria-labelledby': 'pulse-title' }, [
               h('h2', { id: 'pulse-title' }, t('نبض هفته', 'Weekly pulse')),
               resource.render(
                  renderWeek,
                  t(
                     'تراکنشی در این دوره ثبت نشده است.',
                     'No transactions in this period.'
                  )
               )
            ]);
      }
   });
   app.mount(container);
   return () => app.unmount();
});
