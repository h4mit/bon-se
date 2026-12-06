import { UnprocessableEntityException } from '@nestjs/common';
import { PortalProjectPipe } from '../pipe/portal-project.pipe';

describe('PortalProjectPipe', () => {
   const pipe = new PortalProjectPipe();

   it('normalizes a valid portal project', () => {
      expect(pipe.transform(' Bon3 ')).toBe('bon3');
   });

   it.each([undefined, '', 'a', '../bon3', 'بن سه'])(
      'rejects an invalid portal project: %p',
      value => {
         expect(() => pipe.transform(value)).toThrow(
            UnprocessableEntityException
         );
      }
   );
});
