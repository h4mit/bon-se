import { readSessionMarker } from './portal-viewer';

describe('readSessionMarker', () => {
   const clear = (name: string) =>
      (document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`);

   afterEach(() => {
      clear('mb_csrf');
      clear('mb_viewer');
   });

   it('is null when signed out', () => {
      document.cookie = 'mb_viewer=abc';
      expect(readSessionMarker()).toBeNull();
   });

   it('changes when the BFF reissues the token with another level', () => {
      document.cookie = 'mb_csrf=session';
      document.cookie = 'mb_viewer=registered-hash';
      const before = readSessionMarker();

      document.cookie = 'mb_viewer=verified-hash';

      expect(before).not.toBeNull();
      expect(readSessionMarker()).not.toBe(before);
   });
});
