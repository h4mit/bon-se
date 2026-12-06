import { isActionBarBadgeValid } from './page-layout-builder.badge';

describe('isActionBarBadgeValid', () => {
   it('accepts no badge and well-formed badges', () => {
      expect(isActionBarBadgeValid(undefined)).toBe(true);
      expect(
         isActionBarBadgeValid({
            source: 'intent',
            key: 'notifications.unread',
            style: 'count'
         })
      ).toBe(true);
      expect(
         isActionBarBadgeValid({
            source: 'service',
            serviceKey: 'notifications',
            path: 'v1/unread-count',
            field: 'data.count',
            style: 'dot'
         })
      ).toBe(true);
   });

   it('rejects what the API would reject', () => {
      expect(
         isActionBarBadgeValid({
            source: 'intent',
            key: 'Bad Key',
            style: 'dot'
         })
      ).toBe(false);
      expect(
         isActionBarBadgeValid({
            source: 'service',
            serviceKey: 'notifications',
            path: '../admin',
            field: 'data.count',
            style: 'dot'
         })
      ).toBe(false);
      expect(
         isActionBarBadgeValid({
            source: 'service',
            serviceKey: '',
            path: 'v1/x',
            field: 'count',
            style: 'dot'
         })
      ).toBe(false);
   });
});
