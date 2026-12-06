import { TestBed } from '@angular/core/testing';
import { PortalIntroStateService } from './portal-intro-state.service';

describe('PortalIntroStateService', () => {
   let service: PortalIntroStateService;

   beforeEach(() => {
      localStorage.clear();
      service = TestBed.inject(PortalIntroStateService);
   });

   afterEach(() => {
      jest.restoreAllMocks();
      localStorage.clear();
      document.cookie = 'bon3_portal_intro_v1_bon3=; Path=/; Max-Age=0';
      document.cookie = 'bon3_portal_intro_v1_bon3-partner=; Path=/; Max-Age=0';
   });

   it('stores completion independently for each portal', () => {
      service.markSeen('bon3');

      expect(service.hasSeen('bon3')).toBe(true);
      expect(service.hasSeen('another-portal')).toBe(false);
   });

   it('falls back to a first-party cookie when Safari denies storage writes', () => {
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
         throw new DOMException('Storage denied', 'SecurityError');
      });

      service.markSeen('bon3-partner');

      expect(new PortalIntroStateService().hasSeen('bon3-partner')).toBe(true);
   });
});
