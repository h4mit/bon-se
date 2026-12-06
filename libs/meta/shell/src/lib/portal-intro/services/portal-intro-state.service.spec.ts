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
      document.cookie = 'metabase_portal_intro_v1_metabank=; Path=/; Max-Age=0';
      document.cookie = 'metabase_portal_intro_v1_metati=; Path=/; Max-Age=0';
   });

   it('stores completion independently for each portal', () => {
      service.markSeen('metabank');

      expect(service.hasSeen('metabank')).toBe(true);
      expect(service.hasSeen('another-portal')).toBe(false);
   });

   it('falls back to a first-party cookie when Safari denies storage writes', () => {
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
         throw new DOMException('Storage denied', 'SecurityError');
      });

      service.markSeen('metati');

      expect(new PortalIntroStateService().hasSeen('metati')).toBe(true);
   });
});
