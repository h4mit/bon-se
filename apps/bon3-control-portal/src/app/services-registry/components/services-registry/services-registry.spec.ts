import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
   AdminControlService,
   AdminServicesService
} from '@bon3/control-client';
import type { AdminService } from '@bon3/control-contracts';
import { LocalizationService, RuntimeConfigService } from '@bon3/core';
import { of, throwError } from 'rxjs';
import { ServicesRegistry } from './services-registry';

function service(overrides: Partial<AdminService> = {}): AdminService {
   return {
      key: 'services',
      microserviceKey: 'services',
      url: 'http://services.example.test',
      methods: ['GET'],
      labelFa: 'متامور',
      labelEn: 'services',
      descriptionFa: 'توضیح',
      descriptionEn: 'Description',
      ownerWidgetIds: [],
      status: 'active',
      refreshesSession: false,
      ...overrides
   };
}

const apiMock = {
   listWidgetReleases: vi.fn(() =>
      of([
         {
            widgetId: 'contact-widget',
            displayName: 'مخاطبین',
            version: '1.0.0',
            status: 'active',
            serviceKeys: ['services']
         },
         {
            widgetId: 'chart-widget',
            displayName: 'نمودار',
            version: '1.0.0',
            status: 'active',
            serviceKeys: ['analytics']
         }
      ])
   )
};

const servicesMock = {
   list: vi.fn(() => of([service()])),
   create: vi.fn((input: { key: string }) => of(service({ key: input.key }))),
   update: vi.fn(() => of(service({ labelFa: 'جدید' }))),
   setWidgets: vi.fn((_key: string, widgetIds: string[]) =>
      of(service({ ownerWidgetIds: widgetIds }))
   ),
   setStatus: vi.fn(() => of(service({ status: 'paused' }))),
   remove: vi.fn(() => of({ ok: true }))
};

function serverError(fa: string): HttpErrorResponse {
   return new HttpErrorResponse({
      status: 409,
      error: { success: false, code: 'service_exists', message: { fa, en: fa } }
   });
}

describe('ServicesRegistry', () => {
   beforeEach(async () => {
      vi.clearAllMocks();
      await TestBed.configureTestingModule({
         imports: [ServicesRegistry],
         providers: [
            { provide: AdminControlService, useValue: apiMock },
            { provide: AdminServicesService, useValue: servicesMock },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            },
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale: 'fa' }) }
            }
         ]
      }).compileComponents();
   });

   function create(): ServicesRegistry {
      const fixture = TestBed.createComponent(ServicesRegistry);
      fixture.detectChanges();
      return fixture.componentInstance;
   }

   it('loads services from the single services API', async () => {
      const comp = create();
      await comp.load();

      expect(comp.items().map(item => item.key)).toEqual(['services']);
   });

   it('creates a service with one request and without a port', async () => {
      const comp = create();
      comp.openCreateModal();
      comp.form.setValue({
         key: 'accounts',
         labelFa: 'متافین',
         labelEn: 'accounts',
         url: 'http://accounts.example.test',
         port: null,
         methods: 'get, POST, get',
         descriptionFa: '',
         descriptionEn: '',
         refreshesSession: false
      });

      await comp.submit();

      expect(servicesMock.create).toHaveBeenCalledWith({
         key: 'accounts',
         url: 'http://accounts.example.test',
         methods: ['GET', 'POST'],
         labelFa: 'متافین',
         labelEn: 'accounts',
         descriptionFa: '',
         descriptionEn: '',
         refreshesSession: false
      });
      expect(comp.modalOpen()).toBe(false);
      expect(comp.items().map(item => item.key)).toContain('accounts');
   });

   it('blocks a target without a scheme before sending', async () => {
      const comp = create();
      comp.form.setValue({
         key: 'payments',
         labelFa: 'متاپی',
         labelEn: 'payments',
         url: 'payments.example.test',
         port: null,
         methods: 'GET',
         descriptionFa: '',
         descriptionEn: '',
         refreshesSession: false
      });

      await comp.submit();

      expect(comp.form.controls.url.invalid).toBe(true);
      expect(servicesMock.create).not.toHaveBeenCalled();
   });

   it('rejects unknown methods locally', async () => {
      const comp = create();
      comp.form.setValue({
         key: 'payments',
         labelFa: 'متاپی',
         labelEn: 'payments',
         url: 'http://payments.example.test',
         port: null,
         methods: 'GET, FOO',
         descriptionFa: '',
         descriptionEn: '',
         refreshesSession: false
      });

      await comp.submit();

      expect(comp.formErrorText()).toBe('control.services.methods_invalid');
      expect(servicesMock.create).not.toHaveBeenCalled();
   });

   it('keeps the modal open and shows the server message on failure', async () => {
      servicesMock.create.mockReturnValueOnce(
         throwError(() => serverError('سرویسی با این کلید از قبل ثبت شده است.'))
      );
      const comp = create();
      comp.openCreateModal();
      comp.form.setValue({
         key: 'services',
         labelFa: 'متامور',
         labelEn: 'services',
         url: 'http://services.example.test',
         port: null,
         methods: 'GET',
         descriptionFa: '',
         descriptionEn: '',
         refreshesSession: false
      });

      await comp.submit();

      expect(comp.modalOpen()).toBe(true);
      expect(comp.formErrorText()).toBe(
         'سرویسی با این کلید از قبل ثبت شده است.'
      );
   });

   it('edits with a partial update that clears the port', async () => {
      const comp = create();
      comp.startEdit(service({ port: 8080 }));
      expect(comp.form.controls.key.disabled).toBe(true);
      comp.form.controls.port.setValue(null);

      await comp.submit();

      expect(servicesMock.update).toHaveBeenCalledWith('services', {
         url: 'http://services.example.test',
         port: null,
         methods: ['GET'],
         labelFa: 'متامور',
         labelEn: 'services',
         descriptionFa: 'توضیح',
         descriptionEn: 'Description',
         refreshesSession: false
      });
   });

   it('toggles the status without rewriting the contract', async () => {
      const comp = create();
      await comp.load();

      await comp.toggleActive(comp.items()[0]);

      expect(servicesMock.setStatus).toHaveBeenCalledWith('services', 'paused');
      expect(comp.items()[0].status).toBe('paused');
   });

   it('deletes with one request and removes the card', async () => {
      const comp = create();
      await comp.load();
      comp.openDeleteModal(comp.items()[0]);

      await comp.remove(comp.items()[0]);

      expect(servicesMock.remove).toHaveBeenCalledWith('services');
      expect(comp.items()).toEqual([]);
      expect(comp.deleteModalOpen()).toBe(false);
   });

   it('does not delete a service that widgets own', async () => {
      const comp = create();

      await comp.remove(service({ ownerWidgetIds: ['contact-widget'] }));

      expect(servicesMock.remove).not.toHaveBeenCalled();
   });

   it('offers widgets that declare the service and saves the selection', async () => {
      const comp = create();
      comp.openWidgetAssignModal(service());
      await comp.loadWidgets();

      expect(comp.availableWidgets().map(widget => widget.widgetId)).toEqual([
         'contact-widget'
      ]);

      comp.toggleWidgetSelection('contact-widget', true);
      await comp.saveWidgetAssignments();

      expect(servicesMock.setWidgets).toHaveBeenCalledWith('services', [
         'contact-widget'
      ]);
      expect(comp.assignModalOpen()).toBe(false);
   });
});
