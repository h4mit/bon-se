import { category, date, number, rial } from '../shared/format';

export function TransactionRow({ item, locale }) {
   return (
      <li>
         <span
            aria-hidden="true"
            className={'direction ' + (item.amount > 0 ? 'credit' : '')}
         >
            <svg viewBox="0 0 24 24">
               <path
                  d={
                     item.amount > 0
                        ? 'm17 6-11 11m0-8v8h8'
                        : 'm6 17 11-11m-8 0h8v8'
                  }
               />
            </svg>
         </span>
         <div className="merchant">
            <strong>{item.title}</strong>
            <small>
               {category(item.category, locale)} ·{' '}
               <time dateTime={item.occurredAt}>
                  {date(item.occurredAt, locale)}
               </time>
            </small>
         </div>
         <div className={'amount ' + (item.amount > 0 ? 'positive' : '')}>
            <bdi dir="ltr">
               {item.amount > 0 ? '+' : '−'}
               {number(Math.abs(item.amount), locale)}
            </bdi>{' '}
            <small>{rial(locale)}</small>
         </div>
      </li>
   );
}
