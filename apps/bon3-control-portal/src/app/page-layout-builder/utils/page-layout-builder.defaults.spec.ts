import {
   blankLayout,
   normalizeLayout,
   section
} from './page-layout-builder.defaults';

describe('page layout defaults', () => {
   it('creates a vertical widget section by default', () => {
      expect(section('main')).toEqual({
         type: 'widgets',
         sectionId: 'main',
         direction: 'vertical',
         items: [{ type: 'slot', slotId: 'slot-1' }]
      });
      expect(blankLayout().sections).toEqual([]);
   });

   it('migrates legacy multi-slot sections to horizontal', () => {
      const layout = normalizeLayout({
         layout: 'legacy',
         sections: [
            {
               type: 'widgets',
               sectionId: 'legacy-widgets',
               items: [
                  { type: 'slot', slotId: 'one' },
                  { type: 'slot', slotId: 'two' }
               ]
            }
         ]
      });

      expect(layout.sections[0].direction).toBe('horizontal');
   });

   it('migrates legacy single-slot sections to vertical', () => {
      const layout = normalizeLayout({
         layout: 'legacy',
         sections: [
            {
               type: 'widgets',
               sectionId: 'legacy-widget',
               items: [{ type: 'slot', slotId: 'only' }]
            }
         ]
      });

      expect(layout.sections[0].direction).toBe('vertical');
   });
});
