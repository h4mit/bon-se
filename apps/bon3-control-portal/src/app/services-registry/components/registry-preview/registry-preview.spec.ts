import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { AdminServicesService } from '@bon3/control-client';
import type {
   AdminService,
   AdminServicePreview
} from '@bon3/control-contracts';
import { LocalizationService, RuntimeConfigService } from '@bon3/core';
import { RegistryPreview } from './registry-preview';

function entry(
   key: string,
   status: AdminService['status'] = 'active'
): AdminService {
   return {
      key,
      status,
      previewPath: `/api/${key}/1/sample`,
      microserviceKey: key,
      url: '',
      methods: ['GET'],
      labelFa: key,
      labelEn: key,
      descriptionFa: '',
      descriptionEn: '',
      ownerWidgetIds: [],
      refreshesSession: false
   };
}
const accounts = entry('accounts');
const paused = entry('pockets', 'paused');
const reply = {
   status: 200,
   elapsedMs: 4,
   data: { accounts: [{ title: 'Everyday', balance: 1200 }] }
};

describe('RegistryPreview', () => {
   const api = { preview: vi.fn() };
   const request = (root: HTMLElement) => root.querySelector('button')!;

   beforeEach(() => {
      api.preview.mockReset();
      TestBed.configureTestingModule({
         imports: [RegistryPreview],
         providers: [
            { provide: AdminServicesService, useValue: api },
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale: 'en' }) }
            },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
   });

   function render(items: AdminService[]) {
      const fixture = TestBed.createComponent(RegistryPreview);
      fixture.componentRef.setInput('services', items);
      fixture.detectChanges();
      return fixture;
   }

   it('offers only advertised services, displaying a live human-readable and JSON response', () => {
      api.preview.mockReturnValue(of(reply));
      const other = { ...accounts, key: 'unrelated', previewPath: undefined };
      const fixture = render([other, paused, accounts]);
      const root: HTMLElement = fixture.nativeElement;
      expect(root.querySelectorAll('option')).toHaveLength(2);
      expect(root.querySelector('select')?.value).toBe('accounts');
      expect(api.preview).not.toHaveBeenCalled();
      request(root).click();
      fixture.detectChanges();
      expect(api.preview).toHaveBeenCalledExactlyOnceWith('accounts');
      expect(root.querySelector('[role="status"]')?.textContent).toContain(
         'HTTP 200'
      );
      expect(root.querySelector('dt')?.textContent).toContain('Everyday');
      expect(root.querySelector('pre')?.textContent).toContain(
         '"balance": 1200'
      );
   });

   it('clears old results and cancels in-flight requests on selection change', () => {
      const stream = new Subject<AdminServicePreview>();
      api.preview.mockReturnValue(stream);
      const fixture = render([accounts, paused]);
      const root: HTMLElement = fixture.nativeElement;
      request(root).click();
      fixture.detectChanges();
      expect(request(root).disabled).toBe(true);
      const select = root.querySelector('select')!;
      select.value = 'pockets';
      select.dispatchEvent(new Event('change'));
      stream.next(reply);
      fixture.detectChanges();
      expect(root.querySelector('pre')).toBeNull();
      expect(request(root).disabled).toBe(true);
      expect(api.preview).toHaveBeenCalledTimes(1);
   });

   it('shows an upstream failure and permits retry without an automatic new request', () => {
      api.preview.mockReturnValueOnce(
         throwError(() => new HttpErrorResponse({ status: 502 }))
      );
      api.preview.mockReturnValueOnce(of(reply));
      const fixture = render([accounts]);
      const root: HTMLElement = fixture.nativeElement;
      request(root).click();
      fixture.detectChanges();
      expect(root.querySelector('[role="alert"]')).not.toBeNull();
      expect(request(root).disabled).toBe(false);
      request(root).click();
      fixture.detectChanges();
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(root.querySelector('pre')).not.toBeNull();
   });
});
