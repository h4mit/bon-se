import type { Model } from 'mongoose';
import { ServiceContractRepositoryImpl } from '../repository/service-contract.repository.impl';
import type { ServiceContractEntity } from '../schema/index';

describe('ServiceContractRepositoryImpl service assignments', () => {
   it('returns unique widget IDs assigned to an active backend service', async () => {
      const exec = jest.fn().mockResolvedValue([
         {
            ownerWidgetIds: ['account-widget', 'transfer-widget'],
            methods: ['GET']
         },
         { ownerWidgetIds: ['transfer-widget'], methods: ['POST'] }
      ]);
      const lean = jest.fn().mockReturnValue({ exec });
      const find = jest.fn().mockReturnValue({ lean });
      const repository = new ServiceContractRepositoryImpl({
         find
      } as unknown as Model<ServiceContractEntity>);

      await expect(
         repository.activePolicyForService('payments')
      ).resolves.toEqual({
         widgetIds: ['account-widget', 'transfer-widget'],
         methods: ['GET', 'POST'],
         refreshesSession: false
      });
      expect(find).toHaveBeenCalledWith(
         { status: 'active', microserviceKey: 'payments' },
         { ownerWidgetIds: 1, methods: 1, refreshesSession: 1 }
      );
   });

   it('fails closed when a backend service has no active widget assignment', async () => {
      const repository = new ServiceContractRepositoryImpl({
         find: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
               exec: jest.fn().mockResolvedValue([])
            })
         })
      } as unknown as Model<ServiceContractEntity>);

      await expect(
         repository.activePolicyForService('payments')
      ).resolves.toBeNull();
   });
});
