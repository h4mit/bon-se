import type { ServiceRegistryRepository } from '../../service-registry/repository/service-registry.repository';
import type { ServiceContractRepository } from '../../widgets/repository/service-contract.repository';
import { ProxyRouteService } from '../service/proxy-route.service';

describe('ProxyRouteService', () => {
   const microservice = jest.fn();
   const activePolicyForService = jest.fn();
   const service = new ProxyRouteService(
      { microservice } as unknown as ServiceRegistryRepository,
      { activePolicyForService } as unknown as ServiceContractRepository
   );

   beforeEach(() => jest.clearAllMocks());

   it.each(['fa', 'en', 'admin', 'auth', 'docs'])(
      'rejects reserved service key %s before repository access',
      async microserviceKey => {
         await expect(
            service.resolve({ microserviceKey, version: 'bon3' })
         ).rejects.toMatchObject({
            response: 'proxy_not_found',
            status: 404
         });
         expect(microservice).not.toHaveBeenCalled();
         expect(activePolicyForService).not.toHaveBeenCalled();
      }
   );

   it('still resolves a registered non-reserved service', async () => {
      microservice.mockResolvedValue({
         key: 'payments',
         url: 'https://payments.internal'
      });
      activePolicyForService.mockResolvedValue({
         methods: ['GET'],
         widgetIds: ['cards'],
         refreshesSession: false
      });

      await expect(
         service.resolve({
            microserviceKey: 'payments',
            version: 'v1',
            path: 'cards'
         })
      ).resolves.toEqual({
         microserviceKey: 'payments',
         url: 'https://payments.internal',
         path: 'v1/cards',
         allowedMethods: ['GET'],
         widgetIds: ['cards'],
         refreshesSession: false
      });
   });
});
