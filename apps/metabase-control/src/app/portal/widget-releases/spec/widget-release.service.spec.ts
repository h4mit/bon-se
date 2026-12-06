import { BadRequestException } from '@nestjs/common';
import { WidgetReleaseService } from '../service/widget-release.service';

describe('WidgetReleaseService authentication policy', () => {
   const releases = {
      upsert: jest.fn(),
      list: jest.fn(),
      get: jest.fn(),
      setStatus: jest.fn(),
      setChannel: jest.fn(),
      delete: jest.fn(),
      exists: jest.fn().mockResolvedValue(false)
   };
   const services = {
      get: jest.fn(),
      addOwner: jest.fn().mockResolvedValue(1),
      isWidgetInUse: jest.fn().mockResolvedValue(false)
   };
   const versions = { delete: jest.fn() };
   const bindings = { deleteByWidgetId: jest.fn() };
   const storage = { uploadObject: jest.fn(), deleteObject: jest.fn() };
   const cache = { deletePrefix: jest.fn().mockResolvedValue(undefined) };
   const pages = {
      isWidgetInUse: jest.fn().mockResolvedValue(false),
      isAuthenticationWidgetInUse: jest.fn().mockResolvedValue(false)
   };
   const consistency = {
      withActive: jest.fn((_keys, work) => work()),
      withResourceWrite: jest.fn(async (_key, resolve, work) => {
         await resolve();
         return work();
      }),
      beginDeletion: jest.fn(async (_key, prepare) => ({
         owner: true,
         completed: false,
         operationId: 'deletion-1',
         payload: await prepare()
      })),
      finishDeletion: jest.fn((_key, _operationId, _state, work) => work())
   };
   const service = new WidgetReleaseService(
      releases as never,
      services as never,
      pages as never,
      versions as never,
      bindings as never,
      storage as never,
      cache as never,
      consistency as never,
      { log: jest.fn() } as never
   );

   beforeEach(() => {
      jest.resetAllMocks();
      releases.exists.mockResolvedValue(false);
      releases.list.mockResolvedValue([]);
      services.addOwner.mockResolvedValue(1);
      services.isWidgetInUse.mockResolvedValue(false);
      pages.isWidgetInUse.mockResolvedValue(false);
      pages.isAuthenticationWidgetInUse.mockResolvedValue(false);
      cache.deletePrefix.mockResolvedValue(undefined);
      consistency.withActive.mockImplementation((_keys, work) => work());
      consistency.withResourceWrite.mockImplementation(
         async (_key, resolve, work) => {
            await resolve();
            return work();
         }
      );
      consistency.beginDeletion.mockImplementation(async (_key, prepare) => ({
         owner: true,
         completed: false,
         operationId: 'deletion-1',
         payload: await prepare()
      }));
      consistency.finishDeletion.mockImplementation(
         (_key, _operationId, _state, work) => work()
      );
   });

   it.each([
      ['isAuthenticationWidgetInUse', 'widget_used_for_authentication'],
      ['isWidgetInUse', 'widget_used_in_pages']
   ] as const)(
      'rejects deletion when %s reports a reference',
      async (check, code) => {
         pages[check].mockResolvedValueOnce(true);

         await expect(
            service.delete('payment-widget', '1.0.0')
         ).rejects.toMatchObject({ response: { message: code } });
         expect(releases.delete).not.toHaveBeenCalled();
      }
   );

   it('deletes a release without checking legacy service-menu widget references', async () => {
      releases.get.mockResolvedValueOnce({
         widgetId: 'payment-widget',
         version: '1.0.0',
         artifactKey: ''
      });

      await service.delete('payment-widget', '1.0.0');

      expect(releases.delete).toHaveBeenCalledWith('payment-widget', '1.0.0');
   });

   it('cleans legacy widget metadata after deleting the final release', async () => {
      releases.get.mockResolvedValueOnce({
         widgetId: 'payment-widget',
         version: '1.0.0',
         artifactKey: ''
      });

      await service.delete('payment-widget', '1.0.0');

      expect(versions.delete).toHaveBeenCalledWith('payment-widget', '1.0.0');
      expect(bindings.deleteByWidgetId).toHaveBeenCalledWith('payment-widget');
   });

   it('keeps widget bindings while another release remains', async () => {
      releases.get.mockResolvedValueOnce({
         widgetId: 'payment-widget',
         version: '1.0.0',
         artifactKey: ''
      });
      releases.exists.mockResolvedValueOnce(true);
      releases.list.mockResolvedValueOnce([
         { widgetId: 'payment-widget', version: '2.0.0' }
      ]);

      await service.delete('payment-widget', '1.0.0');

      expect(versions.delete).toHaveBeenCalledWith('payment-widget', '1.0.0');
      expect(bindings.deleteByWidgetId).not.toHaveBeenCalled();
   });

   it('reports a missing release without finishing deletion', async () => {
      releases.get.mockResolvedValueOnce(null);

      await expect(
         service.delete('payment-widget', '9.9.9')
      ).rejects.toMatchObject({ response: { message: 'release_not_found' } });

      expect(storage.deleteObject).not.toHaveBeenCalled();
      expect(consistency.finishDeletion).not.toHaveBeenCalled();
   });

   it('rejects a different version after the final release was deleted', async () => {
      consistency.beginDeletion.mockResolvedValueOnce({
         owner: false,
         completed: true,
         operationId: 'deletion-1',
         payload: {
            widgetId: 'payment-widget',
            version: '1.0.0',
            artifactKeys: []
         }
      });

      await expect(
         service.delete('payment-widget', '9.9.9')
      ).rejects.toMatchObject({
         response: { message: 'release_not_found' }
      });
      expect(storage.deleteObject).not.toHaveBeenCalled();
      expect(consistency.finishDeletion).not.toHaveBeenCalled();
   });

   it('retries every artifact when an artifact cleanup fails midway', async () => {
      const release = {
         widgetId: 'payment-widget',
         version: '1.0.0',
         artifactKey: 'artifact-en',
         artifactKeyFa: 'artifact-fa',
         metadataArtifactKey: 'artifact-metadata'
      };
      releases.get.mockResolvedValue(release);
      storage.deleteObject
         .mockResolvedValueOnce(undefined)
         .mockRejectedValueOnce(new Error('artifact_delete_failed'));

      await expect(service.delete('payment-widget', '1.0.0')).rejects.toThrow(
         'artifact_delete_failed'
      );
      expect(releases.delete).not.toHaveBeenCalled();

      storage.deleteObject.mockResolvedValue(undefined);
      await service.delete('payment-widget', '1.0.0');

      expect(storage.deleteObject).toHaveBeenCalledWith('artifact-en');
      expect(storage.deleteObject).toHaveBeenCalledWith('artifact-fa');
      expect(storage.deleteObject).toHaveBeenCalledWith('artifact-metadata');
      expect(releases.delete).toHaveBeenCalledTimes(1);
   });

   it('resumes legacy version cleanup after the release was deleted', async () => {
      releases.get.mockResolvedValueOnce({
         widgetId: 'payment-widget',
         version: '1.0.0',
         artifactKey: ''
      });
      versions.delete
         .mockRejectedValueOnce(new Error('version_delete_failed'))
         .mockResolvedValueOnce(undefined);

      await expect(service.delete('payment-widget', '1.0.0')).rejects.toThrow(
         'version_delete_failed'
      );
      consistency.beginDeletion.mockResolvedValueOnce({
         owner: false,
         completed: false,
         operationId: 'deletion-1',
         payload: {
            widgetId: 'payment-widget',
            version: '1.0.0',
            artifactKeys: []
         }
      });
      await expect(
         service.delete('payment-widget', '1.0.0')
      ).resolves.toBeUndefined();

      expect(releases.delete).toHaveBeenCalledTimes(2);
      expect(versions.delete).toHaveBeenCalledTimes(2);
      expect(bindings.deleteByWidgetId).toHaveBeenCalledTimes(1);
   });

   it('resumes binding cleanup after the final release was deleted', async () => {
      releases.get.mockResolvedValueOnce({
         widgetId: 'payment-widget',
         version: '1.0.0',
         artifactKey: ''
      });
      bindings.deleteByWidgetId
         .mockRejectedValueOnce(new Error('binding_delete_failed'))
         .mockResolvedValueOnce(undefined);

      await expect(service.delete('payment-widget', '1.0.0')).rejects.toThrow(
         'binding_delete_failed'
      );
      consistency.beginDeletion.mockResolvedValueOnce({
         owner: false,
         completed: false,
         operationId: 'deletion-1',
         payload: {
            widgetId: 'payment-widget',
            version: '1.0.0',
            artifactKeys: []
         }
      });
      await expect(
         service.delete('payment-widget', '1.0.0')
      ).resolves.toBeUndefined();

      expect(releases.delete).toHaveBeenCalledTimes(2);
      expect(versions.delete).toHaveBeenCalledTimes(2);
      expect(bindings.deleteByWidgetId).toHaveBeenCalledTimes(2);
   });

   it.each(['paused', 'archived'] as const)(
      'rejects the %s status while the widget is assigned to a service',
      async status => {
         services.isWidgetInUse.mockResolvedValueOnce(true);

         await expect(
            service.setStatus('payment-widget', '1.0.0', status)
         ).rejects.toMatchObject({
            response: { message: 'widget_used_in_services' }
         });
         expect(releases.setStatus).not.toHaveBeenCalled();
      }
   );

   it('does not allow an inactive upsert to bypass the service assignment rule', async () => {
      services.isWidgetInUse.mockResolvedValueOnce(true);

      await expect(
         service.save({
            widgetId: 'payment-widget',
            version: '1.0.0',
            buildUrl: '/api/assets/payment-widget',
            status: 'archived'
         })
      ).rejects.toMatchObject({
         response: { message: 'widget_used_in_services' }
      });
      expect(releases.upsert).not.toHaveBeenCalled();
   });

   it('rejects an active authentication release missing localized artifacts', async () => {
      await expect(
         service.save({
            widgetId: 'metabank-auth-0.1.0',
            version: '0.1.0',
            kind: 'authentication',
            elementTag: 'mbw-metabank-auth',
            buildUrl: 'https://cdn.example/auth.en.js',
            status: 'active'
         })
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(releases.upsert).not.toHaveBeenCalled();
   });

   it('accepts an authentication artifact larger than 100 KiB', async () => {
      storage.uploadObject.mockResolvedValue({
         key: 'widgets/metabank-auth/auth.en.js',
         url: 'https://cdn.example/auth.en.js'
      });

      await expect(
         service.uploadArtifact(
            {
               widgetId: 'metabank-auth-0.1.0',
               version: '0.1.0',
               kind: 'authentication'
            },
            {
               originalname: 'auth.en.js',
               mimetype: 'text/javascript',
               buffer: Buffer.alloc(100 * 1024 + 1)
            }
         )
      ).resolves.toMatchObject({
         buildUrl: '/api/assets/widgets%2Fmetabank-auth%2Fauth.en.js'
      });
      expect(storage.uploadObject).toHaveBeenCalledTimes(1);
   });

   it('reports a missing release instead of changing any channel', async () => {
      releases.setChannel.mockResolvedValueOnce(false);

      await expect(
         service.setChannel('payment-widget', '9.9.9', 'stable')
      ).rejects.toMatchObject({ response: { message: 'release_not_found' } });
      expect(cache.deletePrefix).not.toHaveBeenCalled();
   });

   it('does not allow a paused incomplete auth release to be activated', async () => {
      releases.get.mockResolvedValue({
         widgetId: 'metabank-auth-0.1.0',
         version: '0.1.0',
         kind: 'authentication',
         buildUrl: ''
      });

      await expect(
         service.setStatus('metabank-auth-0.1.0', '0.1.0', 'active')
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(releases.setStatus).not.toHaveBeenCalled();
   });

   it('connects an active release to the services it declares', async () => {
      await service.save({
         widgetId: 'contact-widget-1.0.0',
         version: '1.0.0',
         buildUrl: '/api/assets/contact-widget',
         status: 'active',
         serviceKeys: ['metamore', 'metapod']
      });

      expect(services.get).toHaveBeenCalledWith('metamore');
      expect(services.addOwner).toHaveBeenCalledWith(
         ['metamore', 'metapod'],
         'contact-widget-1.0.0'
      );
   });

   it('does not connect a paused release or one without services', async () => {
      await service.save({
         widgetId: 'contact-widget-1.0.0',
         version: '1.0.0',
         buildUrl: '/api/assets/contact-widget',
         status: 'paused',
         serviceKeys: ['metamore']
      });
      await service.save({
         widgetId: 'contact-widget-1.0.0',
         version: '1.0.0',
         buildUrl: '/api/assets/contact-widget',
         status: 'active'
      });

      expect(services.addOwner).not.toHaveBeenCalled();
   });

   it('connects a release when it is activated later', async () => {
      releases.get.mockResolvedValueOnce({
         widgetId: 'contact-widget-1.0.0',
         version: '1.0.0',
         kind: 'content',
         buildUrl: '/api/assets/contact-widget',
         serviceKeys: ['metamore']
      });

      await service.setStatus('contact-widget-1.0.0', '1.0.0', 'active');

      expect(services.addOwner).toHaveBeenCalledWith(
         ['metamore'],
         'contact-widget-1.0.0'
      );
   });
});
