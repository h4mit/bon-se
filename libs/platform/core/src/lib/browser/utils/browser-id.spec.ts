import { browserId } from './browser-id';

describe('browserId', () => {
   it('uses randomUUID when the browser provides it', () => {
      const randomUUID = vi
         .spyOn(globalThis.crypto, 'randomUUID')
         .mockReturnValue('11111111-1111-4111-8111-111111111111');

      expect(browserId()).toBe('11111111-1111-4111-8111-111111111111');
      randomUUID.mockRestore();
   });

   it('falls back to getRandomValues for Safari/WebViews without randomUUID', () => {
      const original = globalThis.crypto.randomUUID;
      Object.defineProperty(globalThis.crypto, 'randomUUID', {
         configurable: true,
         value: undefined
      });
      const getRandomValues = vi
         .spyOn(globalThis.crypto, 'getRandomValues')
         .mockImplementation(array => {
            (array as Uint8Array).fill(1);
            return array;
         });

      expect(browserId()).toMatch(/^01010101-0101-4101-8101-010101010101$/);

      getRandomValues.mockRestore();
      Object.defineProperty(globalThis.crypto, 'randomUUID', {
         configurable: true,
         value: original
      });
   });
});
