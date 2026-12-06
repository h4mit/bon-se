import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ServiceContractRepository } from '../repository/service-contract.repository';

/** Service contract rules that span more than a single write. */
@Injectable()
export class ServiceContractService {
   constructor(
      private readonly contracts: ServiceContractRepository,
      private readonly logger: Logger
   ) {}

   /**
    * Deletes a contract no widget owns any more.
    * @throws BadRequestException while widgets still own it.
    */
   async delete(serviceKey: string): Promise<boolean> {
      const contract = await this.contracts.find(serviceKey);
      if (!contract) {
         this.logger.warn(
            `Service contract not found for deletion: serviceKey="${serviceKey}"`
         );
         return false;
      }
      if (contract.ownerWidgetIds?.length) {
         this.logger.warn(
            `Service contract "${serviceKey}" is still owned by widgets: ${contract.ownerWidgetIds.join(', ')}`
         );
         throw new BadRequestException('service_has_widgets');
      }
      return this.contracts.delete(serviceKey);
   }
}
