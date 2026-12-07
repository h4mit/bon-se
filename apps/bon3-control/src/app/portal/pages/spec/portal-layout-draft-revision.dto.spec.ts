import { validateSync } from 'class-validator';
import { PageDraftRevisionDto } from '../dto/page-draft-revision.dto';
import { SavePageLayoutDto } from '../dto/save-page-layout.dto';

describe('page draft revision validation', () => {
   const layout = { layout: 'mobile', sections: [] };

   it('requires an explicit revision or null on creation', () => {
      const check = (input: Record<string, unknown>) =>
         validateSync(
            Object.assign(new SavePageLayoutDto(), layout, input)
         ).filter(error => error.property === 'draftRevision');
      expect(check({})).not.toHaveLength(0);
      expect(check({ draftRevision: 7 })).not.toHaveLength(0);
      expect(check({ draftRevision: null })).toHaveLength(0);
      expect(check({ draftRevision: 'legacy:7' })).toHaveLength(0);
   });

   it.each([undefined, null, '', '7', -1])(
      'rejects invalid write precondition %p',
      value => {
         expect(
            validateSync(
               Object.assign(new PageDraftRevisionDto(), {
                  draftRevision: value
               })
            )
         ).not.toHaveLength(0);
      }
   );
});
