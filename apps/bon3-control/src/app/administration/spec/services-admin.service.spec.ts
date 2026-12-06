import {
   BadRequestException,
   ConflictException,
   NotFoundException
} from '@nestjs/common';
import {
   contractRow,
   createServicesAdmin,
   serviceInput
} from './services-admin.test-helpers';

describe('ServicesAdminService', () => {
   describe('create', () => {
      it('creates the target and an active contract without widgets', async () => {
         const { service, registry } = createServicesAdmin();

         const created = await service.create(serviceInput({ port: 8080 }));

         expect(registry.rows.get('services')).toEqual({
            key: 'services',
            url: 'http://services.example.test',
            port: 8080
         });
         expect(created).toEqual({
            key: 'services',
            microserviceKey: 'services',
            url: 'http://services.example.test',
            port: 8080,
            methods: ['GET', 'POST'],
            labelFa: 'متامور',
            labelEn: 'services',
            descriptionFa: '',
            descriptionEn: '',
            ownerWidgetIds: [],
            status: 'active',
            refreshesSession: false
         });
      });

      it.each(['admin', 'Auth', 'fa'])(
         'rejects the reserved key %s',
         async key => {
            const { service, registry } = createServicesAdmin();

            await expect(
               service.create(serviceInput({ key }))
            ).rejects.toBeInstanceOf(BadRequestException);
            expect(registry.rows.size).toBe(0);
         }
      );

      it('rejects a key that already has a contract', async () => {
         const { service, contracts } = createServicesAdmin();
         contracts.rows.set('services', contractRow());

         await expect(service.create(serviceInput())).rejects.toBeInstanceOf(
            ConflictException
         );
      });

      it('adopts an orphaned target left by an interrupted write', async () => {
         const { service, registry } = createServicesAdmin();
         registry.rows.set('services', {
            key: 'services',
            url: 'services.example.test',
            port: 8000
         });

         const created = await service.create(serviceInput());

         expect(created.url).toBe('http://services.example.test');
         expect(created.port).toBeUndefined();
      });

      it('refuses to repoint a target that another contract exposes', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         registry.rows.set('services', {
            key: 'services',
            url: 'http://old'
         });
         contracts.rows.set(
            'services.legacy',
            contractRow({ serviceKey: 'services.legacy' })
         );

         await expect(service.create(serviceInput())).rejects.toBeInstanceOf(
            ConflictException
         );
         expect(registry.rows.get('services')?.url).toBe('http://old');
      });

      it('removes the new target when the contract write fails', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         contracts.failNextCreate = true;

         await expect(service.create(serviceInput())).rejects.toThrow(
            'write failed'
         );
         expect(registry.rows.has('services')).toBe(false);
      });

      it('restores an adopted target when the contract write fails', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         registry.rows.set('services', {
            key: 'services',
            url: 'http://old',
            port: 9000
         });
         contracts.failNextCreate = true;

         await expect(service.create(serviceInput())).rejects.toThrow(
            'write failed'
         );
         expect(registry.rows.get('services')).toEqual({
            key: 'services',
            url: 'http://old',
            port: 9000
         });
      });
   });

   describe('update', () => {
      it('changes only the given fields and keeps descriptions', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         registry.rows.set('services', {
            key: 'services',
            url: 'http://old',
            port: 9000
         });
         contracts.rows.set('services', contractRow());

         const updated = await service.update('services', {
            labelFa: 'متامور جدید'
         });

         expect(updated).toMatchObject({
            url: 'http://old',
            port: 9000,
            labelFa: 'متامور جدید',
            descriptionFa: 'توضیح',
            descriptionEn: 'Description'
         });
      });

      it('removes the port override when port is null', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         registry.rows.set('services', {
            key: 'services',
            url: 'http://old',
            port: 9000
         });
         contracts.rows.set('services', contractRow());

         const updated = await service.update('services', { port: null });

         expect(updated.url).toBe('http://old');
         expect(updated.port).toBeUndefined();
      });

      it('recreates a missing target from the given URL', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         contracts.rows.set('services', contractRow());

         await service.update('services', { url: 'http://new' });

         expect(registry.rows.get('services')?.url).toBe('http://new');
      });

      it('requires a URL to change the port of a missing target', async () => {
         const { service, contracts } = createServicesAdmin();
         contracts.rows.set('services', contractRow());

         await expect(
            service.update('services', { port: 8080 })
         ).rejects.toBeInstanceOf(BadRequestException);
      });

      it('reports an unknown service', async () => {
         const { service } = createServicesAdmin();

         await expect(
            service.update('missing', { labelFa: 'x' })
         ).rejects.toBeInstanceOf(NotFoundException);
      });
   });

   describe('setWidgets', () => {
      it('assigns released widgets', async () => {
         const { service, contracts } = createServicesAdmin(['contact-widget']);
         contracts.rows.set('services', contractRow());

         const updated = await service.setWidgets('services', [
            'contact-widget'
         ]);

         expect(updated.ownerWidgetIds).toEqual(['contact-widget']);
         expect(updated.descriptionFa).toBe('توضیح');
      });

      it('rejects a widget without a release', async () => {
         const { service, contracts } = createServicesAdmin([]);
         contracts.rows.set('services', contractRow());

         await expect(
            service.setWidgets('services', ['ghost-widget'])
         ).rejects.toBeInstanceOf(BadRequestException);
         expect(contracts.rows.get('services')?.ownerWidgetIds).toEqual([]);
      });

      it('always allows removing a widget', async () => {
         const { service, contracts } = createServicesAdmin([]);
         contracts.rows.set(
            'services',
            contractRow({ ownerWidgetIds: ['retired-widget'] })
         );

         const updated = await service.setWidgets('services', []);

         expect(updated.ownerWidgetIds).toEqual([]);
      });
   });

   it('changes the status only', async () => {
      const { service, contracts } = createServicesAdmin();
      contracts.rows.set('services', contractRow());

      const updated = await service.setStatus('services', 'paused');

      expect(updated).toMatchObject({
         status: 'paused',
         descriptionFa: 'توضیح'
      });
   });

   describe('delete', () => {
      it('deletes the contract and its target', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         registry.rows.set('services', { key: 'services', url: 'http://x' });
         contracts.rows.set('services', contractRow());

         await service.delete('services');

         expect(contracts.rows.size).toBe(0);
         expect(registry.rows.size).toBe(0);
      });

      it('keeps a target that another contract still exposes', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         registry.rows.set('services', { key: 'services', url: 'http://x' });
         contracts.rows.set('services', contractRow());
         contracts.rows.set(
            'services.legacy',
            contractRow({ serviceKey: 'services.legacy' })
         );

         await service.delete('services');

         expect(registry.rows.has('services')).toBe(true);
      });

      it('refuses while widgets own the service', async () => {
         const { service, registry, contracts } = createServicesAdmin();
         registry.rows.set('services', { key: 'services', url: 'http://x' });
         contracts.rows.set(
            'services',
            contractRow({ ownerWidgetIds: ['contact-widget'] })
         );

         await expect(service.delete('services')).rejects.toBeInstanceOf(
            BadRequestException
         );
         expect(registry.rows.has('services')).toBe(true);
         expect(contracts.rows.has('services')).toBe(true);
      });
   });

   it('lists contracts joined with their targets', async () => {
      const { service, registry, contracts } = createServicesAdmin();
      registry.rows.set('services', { key: 'services', url: 'http://x' });
      contracts.rows.set('services', contractRow());
      contracts.rows.set(
         'dangling',
         contractRow({ serviceKey: 'dangling', microserviceKey: 'dangling' })
      );

      const services = await service.list();

      expect(services.map(item => [item.key, item.url])).toEqual([
         ['services', 'http://x'],
         ['dangling', '']
      ]);
   });
});
