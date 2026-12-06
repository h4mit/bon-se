import { WidgetDeploymentAdminController } from '../controller/widget-deployment.admin.controller';
import type { WidgetBindingRepository } from '../../portal/widget-releases/repository/widget-binding.repository';
import type { WidgetVersionRepository } from '../../widgets/repository/widget-version.repository';

describe('WidgetDeploymentAdminController', () => {
   it('upserts a widget binding', async () => {
      const bindings = { upsert: jest.fn() };
      const controller = new WidgetDeploymentAdminController(
         {} as WidgetVersionRepository,
         bindings as unknown as WidgetBindingRepository
      );

      await controller.upsertWidgetBinding({
         portalName: 'p1',
         widgetId: 'w1',
         serviceId: 's1',
         methods: ['GET'],
         queryParams: [],
         intentActions: []
      });

      expect(bindings.upsert).toHaveBeenCalledWith({
         portalName: 'p1',
         widgetId: 'w1',
         serviceId: 's1',
         methods: ['GET'],
         queryParams: [],
         intentActions: []
      });
   });
});
