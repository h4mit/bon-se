import { BadRequestException, type ArgumentsHost } from '@nestjs/common';
import type { AsyncLogService } from '../../logging/service/async-log.service';
import { ServiceErrorFilter } from '../filter/service-error.filter';
import { resolverFixture } from '../../../portal/common/spec/portal-resolver.test-helpers';

describe('portal error attribution', () => {
   async function capture(
      path: string,
      params: Record<string, string>,
      header: string
   ) {
      const { request, guard, context, portals } = resolverFixture();
      Object.assign(request, {
         path,
         params,
         query: {},
         method: 'GET',
         body: {},
         headers: { 'x-bon3-portal': header, 'x-request-id': 'test-request' }
      });
      const failure = new BadRequestException('operation_rejected');
      portals.assertChannelAccess.mockImplementation((name, channel) => {
         if (name === 'unknown') return Promise.reject(failure);
         return Promise.resolve(channel);
      });
      const error = await guard.canActivate(context).then(
         () => failure,
         cause => cause
      );
      const enqueue = jest.fn();
      const json = jest.fn();
      const host = {
         switchToHttp: () => ({
            getRequest: () => request,
            getResponse: () => ({ status: () => ({ json }) })
         })
      } as unknown as ArgumentsHost;
      new ServiceErrorFilter({ enqueue } as unknown as AsyncLogService).catch(
         error,
         host
      );
      expect(enqueue).toHaveBeenCalledTimes(1);
      expect(json).toHaveBeenCalledTimes(1);
      return enqueue.mock.calls[0][0].portal;
   }

   it('keeps canonical portal names isolated across concurrent requests', async () => {
      await expect(
         Promise.all([
            capture(
               '/api/fa/alpha/pages/home',
               { portalName: 'Alpha', lang: 'fa' },
               'beta'
            ),
            capture('/api/auth/portal/start', {}, 'Beta'),
            capture(
               '/api/portal/alpha/service-category',
               { portalName: 'Alpha' },
               'beta'
            ),
            capture('/api/assets/image', {}, 'Alpha'),
            capture('/api/service/v1', {}, 'Beta'),
            capture(
               '/api/admin/portal-catalog/alpha',
               { portalName: 'alpha' },
               'beta'
            ),
            capture(
               '/api/fa/unknown/pages/home',
               { portalName: 'unknown', lang: 'fa' },
               'beta'
            )
         ])
      ).resolves.toEqual(['alpha', 'beta', 'alpha', 'alpha', 'beta', '', '']);
   });
});
