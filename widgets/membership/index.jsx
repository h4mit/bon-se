import { number } from '../shared/format';
import {
   defineResourceWidget,
   privilegeUpdated
} from '../shared/resource-panel';
import css from './membership.css';

function Membership({ data, locale, t }) {
   const member = data.membership;
   return (
      <>
         <div className="card-top">
            <span className="wordmark" lang="en" dir="ltr">
               {member.tier.toUpperCase()}
            </span>
            <span className="seal" aria-hidden="true">
               <i />
            </span>
         </div>
         <p className="caption">{t('دارندهٔ عضویت', 'Member')}</p>
         <p className="member-name">
            <bdi>{member.name}</bdi>
         </p>
         <div className="points">
            <span>{t('امتیاز قابل استفاده', 'Available points')}</span>
            <strong aria-live="polite">
               <bdi>{number(member.points, locale)}</bdi>
            </strong>
         </div>
      </>
   );
}

defineResourceWidget(
   'membership',
   css,
   ['عضویت اونیکس', 'Onyx membership'],
   Membership,
   privilegeUpdated
);
