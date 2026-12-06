import { validate } from 'class-validator';
import { PortalCatalogDto } from '../dto/portal-catalog.dto';

describe('PortalCatalogDto KYC checks', () => {
   it('accepts an empty list to disable every KYC boundary', async () => {
      const dto = Object.assign(new PortalCatalogDto(), { kycChecks: [] });

      const errors = await validate(dto);

      expect(
         errors.find(error => error.property === 'kycChecks')
      ).toBeUndefined();
   });

   it('rejects unknown or duplicate KYC boundaries', async () => {
      const unknown = Object.assign(new PortalCatalogDto(), {
         kycChecks: ['route', 'unknown']
      });
      const duplicate = Object.assign(new PortalCatalogDto(), {
         kycChecks: ['proxy', 'proxy']
      });

      const unknownErrors = await validate(unknown);
      const duplicateErrors = await validate(duplicate);

      expect(
         unknownErrors.find(error => error.property === 'kycChecks')
            ?.constraints
      ).toHaveProperty('isIn');
      expect(
         duplicateErrors.find(error => error.property === 'kycChecks')
            ?.constraints
      ).toHaveProperty('arrayUnique');
   });
});
