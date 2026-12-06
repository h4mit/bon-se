import { convertToParamMap } from '@angular/router';
import { portalRouteParameters } from './portal-route-parameters';

describe('portalRouteParameters', () => {
   it('resolves portal parameters from the full ancestor tree', () => {
      const root = {
         parent: null,
         paramMap: convertToParamMap({ portalName: 'bon3-partner', lang: 'fa' })
      };
      const intermediate = {
         parent: root,
         paramMap: convertToParamMap({})
      };
      const route = {
         parent: intermediate,
         paramMap: convertToParamMap({})
      };

      expect(portalRouteParameters(route as never)).toEqual({
         portalName: 'bon3-partner',
         lang: 'fa'
      });
   });

   it('does not introduce a default portal when the route has no portal', () => {
      const route = {
         parent: null,
         paramMap: convertToParamMap({})
      };

      expect(portalRouteParameters(route as never)).toEqual({
         portalName: '',
         lang: ''
      });
   });
});
