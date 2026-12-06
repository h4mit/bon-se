import { UnprocessableEntityException } from '@nestjs/common';
import { PortalProjectPipe } from '../pipe/portal-project.pipe';

describe('PortalProjectPipe', () => {
   const pipe = new PortalProjectPipe();

   it('normalizes a valid portal project', () => {
      expect(pipe.transform(' MetaBank ')).toBe('metabank');
   });

   it.each([undefined, '', 'a', '../metabank', 'متابانک'])(
      'rejects an invalid portal project: %p',
      value => {
         expect(() => pipe.transform(value)).toThrow(
            UnprocessableEntityException
         );
      }
   );
});
