import type { PageSection } from '../types/page-layout-builder.types';
import {
   removeWidgetMutation,
   setSlotPermissionsMutation
} from './page-layout-builder.logic';

describe('page layout slot permissions', () => {
   const sections: PageSection[] = [
      {
         type: 'widgets',
         sectionId: 'main',
         items: [
            { type: 'slot', slotId: 'loan', widgetId: 'loan-widget' },
            { type: 'slot', slotId: 'other', widgetId: 'other-widget' }
         ]
      }
   ];
   const loan = ['widget:metabank-widget-loan:VIEW'];

   it('sets permissions on the target slot only', () => {
      const next = setSlotPermissionsMutation(sections, 'main', 'loan', loan);

      expect(next[0]?.items?.[0]).toMatchObject({ requiredPermissions: loan });
      expect(next[0]?.items?.[1]).not.toHaveProperty('requiredPermissions');
   });

   it('drops the permission list when it becomes empty', () => {
      const withPermissions = setSlotPermissionsMutation(
         sections,
         'main',
         'loan',
         loan
      );
      const cleared = setSlotPermissionsMutation(
         withPermissions,
         'main',
         'loan',
         []
      );

      expect(JSON.parse(JSON.stringify(cleared[0]?.items?.[0]))).toEqual({
         type: 'slot',
         slotId: 'loan',
         widgetId: 'loan-widget'
      });
   });

   it('clears the permissions together with the widget', () => {
      const next = removeWidgetMutation(
         setSlotPermissionsMutation(sections, 'main', 'loan', loan),
         'main',
         'loan'
      );

      expect(JSON.parse(JSON.stringify(next[0]?.items?.[0]))).toEqual({
         type: 'slot',
         slotId: 'loan'
      });
   });
});
