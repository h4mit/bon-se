import {
   BadGatewayException,
   ConflictException,
   NotFoundException
} from '@nestjs/common';
import { RegistryPreviewService } from '../service/registry-preview.service';
import {
   createServicesAdmin,
   serviceInput
} from './services-admin.test-helpers';

const key = 'bon3-demo-accounts';
const origin = 'http://127.0.0.1:4328';
const sample = `/api/${key}/1/sample`;
const data = { accounts: [{ balance: 2500 }] };

describe('registry service previews', () => {
   beforeEach(() => {
      jest.replaceProperty(process, 'env', {
         ...process.env,
         BON3_ENVIRONMENT: 'development',
         NODE_ENV: 'test'
      });
   });
   afterEach(() => jest.restoreAllMocks());

   async function fixture(overrides: Parameters<typeof serviceInput>[0] = {}) {
      const { service } = createServicesAdmin();
      const row = await service.create(
         serviceInput({ key, url: origin, methods: ['GET'], ...overrides })
      );
      return { row, service, preview: new RegistryPreviewService(service) };
   }

   it('lists the registered GET sample and fetches it without forwarding credentials', async () => {
      const { row, service, preview } = await fixture();
      const call = jest
         .spyOn(globalThis, 'fetch')
         .mockResolvedValue(Response.json(data));
      expect(row.previewPath).toBe(sample);
      expect(await service.list()).toEqual([row]);
      const result = await preview.run(key);
      expect(result).toEqual({
         data,
         status: 200,
         elapsedMs: expect.any(Number)
      });
      expect(call).toHaveBeenCalledWith(origin + sample, {
         method: 'GET',
         headers: { accept: 'application/json' },
         credentials: 'omit',
         redirect: 'error',
         signal: expect.any(AbortSignal)
      });
   });

   it.each([
      { key: 'unrelated' },
      { url: 'http://different-target.invalid' },
      { port: 4329 },
      { methods: ['POST'] as ['POST'] }
   ])(
      'does not expose or execute an unsupported registration',
      async override => {
         const { row, preview } = await fixture(override);
         const call = jest.spyOn(globalThis, 'fetch');
         expect(row.previewPath).toBeUndefined();
         await expect(preview.run(row.key)).rejects.toBeInstanceOf(
            NotFoundException
         );
         expect(call).not.toHaveBeenCalled();
      }
   );

   it('rechecks the current status and environment on each request', async () => {
      const { service, preview } = await fixture();
      const call = jest.spyOn(globalThis, 'fetch');
      await service.setStatus(key, 'paused');
      await expect(preview.run(key)).rejects.toBeInstanceOf(ConflictException);
      process.env['BON3_ENVIRONMENT'] = 'production';
      expect((await service.get(key)).previewPath).toBeUndefined();
      await expect(preview.run(key)).rejects.toBeInstanceOf(NotFoundException);
      expect(call).not.toHaveBeenCalled();
   });

   it.each([
      () => Response.json({ unknown: [] }),
      () => Response.json({ accounts: 'x'.repeat(70000) }),
      () => new Response('unavailable', { status: 503 }),
      () =>
         new Response('invalid', {
            headers: { 'content-type': 'application/json' }
         })
   ])(
      'does not display malformed or unavailable upstream responses',
      async makeResponse => {
         const { preview } = await fixture();
         jest.spyOn(globalThis, 'fetch').mockResolvedValue(makeResponse());
         await expect(preview.run(key)).rejects.toBeInstanceOf(
            BadGatewayException
         );
      }
   );
});
