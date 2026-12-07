import { createApp, h } from 'vue';
import { category, number, rial, words } from '../shared/format';
import { useBankList } from '../shared/vue-resource';
import { defineWidget } from '../shared/widget';
import css from './spending.css';

defineWidget('bon3-bank-spending', css, (container, host, locale) => {
   const app = createApp({
      setup() {
         const t = (fa, en) => words(locale, fa, en);
         const resource = useBankList(host, '/spending', 'spending', locale);
         function chart(items) {
            const rows = [...items].sort((a, b) => b.amount - a.amount);
            const total = rows.reduce((sum, item) => sum + item.amount, 0);
            const percent = amount =>
               total ? Math.round((amount / total) * 100) : 0;
            return [
               h('p', { class: 'total' }, [
                  h('bdi', number(total, locale)),
                  ' ',
                  h('small', rial(locale))
               ]),
               h(
                  'p',
                  { class: 'muted' },
                  t('مجموع برداشت‌های ثبت‌شده', 'Total recorded debits')
               ),
               h(
                  'div',
                  { class: 'bar', 'aria-hidden': 'true' },
                  rows.map(item =>
                     h('span', {
                        class: 'tone ' + item.category,
                        style: { flexGrow: item.amount }
                     })
                  )
               ),
               h(
                  'ul',
                  rows.map(item =>
                     h('li', { key: item.category }, [
                        h('span', {
                           class: 'dot tone ' + item.category,
                           'aria-hidden': 'true'
                        }),
                        h('span', category(item.category, locale)),
                        h(
                           'small',
                           { class: 'share' },
                           new Intl.NumberFormat(locale, {
                              style: 'percent'
                           }).format(percent(item.amount) / 100)
                        ),
                        h('span', { class: 'amount' }, [
                           h('bdi', number(item.amount, locale)),
                           ' ',
                           h('small', rial(locale))
                        ])
                     ])
                  )
               )
            ];
         }
         return () =>
            h(
               'section',
               { class: 'panel', 'aria-labelledby': 'spending-title' },
               [
                  h(
                     'h2',
                     { id: 'spending-title' },
                     t('الگوی هزینه‌ها', 'Spending breakdown')
                  ),
                  resource.render(
                     chart,
                     t(
                        'هنوز هزینه‌ای ثبت نشده است.',
                        'No spending recorded yet.'
                     )
                  )
               ]
            );
      }
   });
   app.mount(container);
   return () => app.unmount();
});
