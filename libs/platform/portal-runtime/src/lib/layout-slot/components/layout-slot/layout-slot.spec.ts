import { DefaultUrlSerializer } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import {
   isCurrentRouterUrl,
   navigateToChangedUrl
} from '../../utils/router-navigation';

describe('LayoutSlot portal navigation', () => {
   it('does not reload the active route when a widget emits it again', () => {
      const router = routerUrlAdapter('/partner/fa/dashboard');

      expect(isCurrentRouterUrl(router, '/partner/fa/dashboard')).toBe(true);
   });

   it('allows a widget to navigate to a different portal route', () => {
      const router = routerUrlAdapter('/partner/fa/login');

      expect(isCurrentRouterUrl(router, '/partner/fa/dashboard')).toBe(false);
   });

   it('ignores a widget navigation event targeting the active route', () => {
      const navigateByUrl = vi.fn();
      const router = {
         ...routerUrlAdapter('/bon3-partner/fa/personality-question'),
         navigateByUrl
      };
      const target = router.parseUrl('/bon3-partner/fa/personality-question');

      navigateToChangedUrl(router, target);

      expect(navigateByUrl).not.toHaveBeenCalled();
   });

   it('navigates when a widget targets another route', () => {
      const navigateByUrl = vi.fn();
      const router = {
         ...routerUrlAdapter('/bon3-partner/fa/personality-question'),
         navigateByUrl
      };
      const target = router.parseUrl('/bon3-partner/fa/dashboard');

      navigateToChangedUrl(router, target);

      expect(navigateByUrl).toHaveBeenCalledWith(target);
   });

   it('can replace an authentication route when the widget exits', () => {
      const navigateByUrl = vi.fn();
      const router = {
         ...routerUrlAdapter('/partner/fa/login'),
         navigateByUrl
      };
      const target = router.parseUrl('/partner/fa/dashboard');

      navigateToChangedUrl(router, target, { replaceUrl: true });

      expect(navigateByUrl).toHaveBeenCalledWith(target, {
         replaceUrl: true
      });
   });
});

function routerUrlAdapter(url: string) {
   const serializer = new DefaultUrlSerializer();
   return {
      url,
      parseUrl: (value: string) => serializer.parse(value),
      serializeUrl: (value: ReturnType<DefaultUrlSerializer['parse']>) =>
         serializer.serialize(value)
   };
}
