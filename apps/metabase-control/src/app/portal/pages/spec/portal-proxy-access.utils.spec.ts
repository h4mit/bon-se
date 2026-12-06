import type { PortalLayoutSchema } from '@metabase-workspace/control/contracts';
import {
   actionBarAssignments,
   proxyAccess
} from '../helper/portal-proxy-access.utils';
import type { ProxyAccessPage } from '../types/portal-proxy-access.utils.types';

function page(
   schema: Partial<PortalLayoutSchema>,
   meta: Partial<ProxyAccessPage> = {}
): ProxyAccessPage {
   return {
      path: 'dashboard',
      category: 'main',
      icon: 'PAGE',
      order: 0,
      publishedSchema: { layout: 'dashboard', sections: [], ...schema },
      ...meta
   } as ProxyAccessPage;
}

const badgePage = page({
   actionBar: {
      left: {
         iconUrl: '/bell.svg',
         pageName: 'notification',
         badge: {
            source: 'service',
            serviceKey: 'notifications',
            path: 'v1/unread-count',
            field: 'data.count',
            style: 'count'
         }
      }
   }
});

describe('portal proxy access', () => {
   it('matches only the exact service path an action bar badge reads', () => {
      expect(
         actionBarAssignments([badgePage], 'notifications', 'v1/unread-count')
      ).toHaveLength(1);
      expect(
         actionBarAssignments([badgePage], 'notifications', 'v1/messages')
      ).toHaveLength(0);
      expect(
         actionBarAssignments([badgePage], 'payments', 'v1/unread-count')
      ).toHaveLength(0);
   });

   it('ignores badges that a widget publishes', () => {
      const intentPage = page({
         actionBar: {
            left: { badge: { source: 'intent', key: 'x', style: 'dot' } }
         }
      });

      expect(actionBarAssignments([intentPage], 'x', 'x')).toHaveLength(0);
   });

   it('follows the page audience', () => {
      const restricted = page(badgePage.publishedSchema as PortalLayoutSchema, {
         requiredPermissions: ['loans.read']
      });
      const access = proxyAccess([{ page: restricted }], false, null);

      expect(access).toEqual({
         assigned: true,
         allowed: false,
         anonymousAllowed: false,
         kycDenied: false
      });
   });
});
