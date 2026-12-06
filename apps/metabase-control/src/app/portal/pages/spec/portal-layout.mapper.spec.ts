import { validateSync } from 'class-validator';
import { LayoutDto } from '../dto/page.dto';
import { toPortalLayoutSchema } from '../mapper/portal-layout.mapper';

describe('toPortalLayoutSchema', () => {
   it('accepts only static or lottie as the optional icon type', () => {
      const dto = Object.assign(new LayoutDto(), {
         layout: 'grid',
         sections: [],
         path: 'dashboard',
         category: 'pages',
         icon: 'PAGE',
         order: 0,
         labelFa: 'خانه',
         labelEn: 'Home',
         showInMenu: true,
         iconType: 'json'
      });
      expect(validateSync(dto).map(error => error.property)).toContain(
         'iconType'
      );
      dto.iconType = 'lottie';
      expect(validateSync(dto).map(error => error.property)).not.toContain(
         'iconType'
      );
   });
   it('saves a page without an action bar when the builder sends null', () => {
      const dto = Object.assign(new LayoutDto(), {
         layout: 'portal-page-v1',
         sections: [],
         path: 'charge',
         category: 'pages',
         icon: 'PAGE',
         order: 100,
         labelFa: 'شارژ',
         labelEn: 'charge',
         showInMenu: false,
         actionBar: null
      });
      expect(validateSync(dto).map(error => error.property)).not.toContain(
         'actionBar'
      );
      expect(toPortalLayoutSchema(dto)).not.toHaveProperty('actionBar');
   });
   it('maps validated transport items into discriminated contract items', () => {
      const dto = {
         layout: 'grid',
         sections: [
            {
               type: 'widgets',
               sectionId: 'services',
               direction: 'horizontal',
               items: [
                  {
                     type: 'slot',
                     slotId: 'primary',
                     widgetId: 'transfer-0.1.7'
                  },
                  { type: 'service', serviceKey: 'cards' },
                  { type: 'category', categoryKey: 'payments' }
               ]
            }
         ]
      } as LayoutDto;

      expect(toPortalLayoutSchema(dto)).toEqual({
         layout: 'grid',
         sections: [
            {
               type: 'widgets',
               sectionId: 'services',
               direction: 'horizontal',
               items: [
                  {
                     type: 'slot',
                     slotId: 'primary',
                     widgetId: 'transfer-0.1.7'
                  },
                  { type: 'service', serviceKey: 'cards' },
                  { type: 'category', categoryKey: 'payments' }
               ]
            }
         ]
      });
   });

   it('rejects an item when validation was bypassed', () => {
      const dto = {
         layout: 'grid',
         sections: [
            {
               type: 'widgets',
               sectionId: 'services',
               items: [{ type: 'service' }]
            }
         ]
      } as LayoutDto;

      expect(() => toPortalLayoutSchema(dto)).toThrow(
         'Validated layout item is missing serviceKey'
      );
   });

   it('normalizes legacy and explicit KYC visibility policies', () => {
      const dto = {
         layout: 'grid',
         sections: [
            {
               type: 'widgets',
               sectionId: 'kyc-widgets',
               items: [
                  {
                     type: 'slot',
                     slotId: 'legacy-all',
                     allowWithoutKyc: true
                  },
                  {
                     type: 'slot',
                     slotId: 'registered-only',
                     kycVisibility: 'registered'
                  }
               ]
            }
         ]
      } as LayoutDto;

      expect(toPortalLayoutSchema(dto).sections[0]?.items).toEqual([
         {
            type: 'slot',
            slotId: 'legacy-all',
            kycVisibility: 'all'
         },
         {
            type: 'slot',
            slotId: 'registered-only',
            kycVisibility: 'registered'
         }
      ]);
   });
});
