import type { PageSection } from '../types/page-layout-builder.types';
import { FormBuilder } from '@angular/forms';
import {
   createPageLayoutForm,
   pageLayoutMeta
} from './page-layout-builder.form';
import {
   buildLayoutPatch,
   createPageSchema,
   resolveKycVisibility,
   setKycVisibilityMutation
} from './page-layout-builder.logic';

describe('page layout KYC visibility', () => {
   const sections: PageSection[] = [
      {
         type: 'widgets',
         sectionId: 'dashboard',
         items: [
            {
               type: 'slot',
               slotId: 'legacy',
               allowWithoutKyc: true
            },
            { type: 'slot', slotId: 'verified' }
         ]
      }
   ];

   it('maps legacy values without changing their behavior', () => {
      expect(resolveKycVisibility(sections[0].items![0])).toBe('all');
      expect(resolveKycVisibility(sections[0].items![1])).toBe('verified');
   });

   it('sets an exact registered-only policy on the selected item', () => {
      const next = setKycVisibilityMutation(
         sections,
         'dashboard',
         sections[0].items![0],
         'registered'
      );

      expect(next[0].items![0]).toEqual(
         expect.objectContaining({ kycVisibility: 'registered' })
      );
      expect(next[0].items![1]).toEqual(sections[0].items![1]);
   });

   it('defaults new pages to verified and round-trips exact page visibility', () => {
      expect(createPageSchema('dashboard', 'خانه', 'dashboard')).toEqual(
         expect.objectContaining({ kycVisibility: 'verified' })
      );

      const patch = buildLayoutPatch(
         {
            ...createPageSchema('registration', 'ثبت‌نام', 'registration'),
            kycVisibility: 'registered'
         },
         'registration',
         '/api/admin'
      );

      expect(patch.patch.kycVisibility).toBe('registered');
   });

   it('defaults legacy icons to static and preserves a lottie type through the form', () => {
      const form = createPageLayoutForm(new FormBuilder());
      const legacy = buildLayoutPatch(
         { ...createPageSchema('home', 'خانه', 'home'), iconType: undefined },
         'home',
         '/api/admin'
      );
      expect(legacy.patch.iconType).toBe('static');

      const animated = buildLayoutPatch(
         { ...createPageSchema('home', 'خانه', 'home'), iconType: 'lottie' },
         'home',
         '/api/admin'
      );
      form.patchValue(animated.patch);
      expect(pageLayoutMeta(form.getRawValue())).toMatchObject({
         iconType: 'lottie'
      });
   });
});
