import { OperationsAdminController } from '../controller/operations.admin.controller';
import type { ErrorLogRepository } from '../../observability/repository/error-log.repository';
import type { PortalActivityRepository } from '../../portal/activity/repository/portal-activity.repository';
import type { RenderCacheRepository } from '../../service-registry/repository/render-cache.repository';

describe('OperationsAdminController', () => {
   const versions = { set: jest.fn(), list: jest.fn() };
   const renderCache = { list: jest.fn() };
   const controller = new OperationsAdminController(
      versions,
      renderCache as unknown as RenderCacheRepository,
      {} as PortalActivityRepository,
      {} as ErrorLogRepository
   );

   it('lists component versions', async () => {
      versions.list.mockResolvedValue([]);
      expect(await controller.listVersions()).toEqual([]);
   });

   it('lists the render cache', async () => {
      renderCache.list.mockResolvedValue([]);
      expect(await controller.cache()).toEqual([]);
   });
});
