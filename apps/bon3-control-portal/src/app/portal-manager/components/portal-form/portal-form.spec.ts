import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RuntimeConfigService, ToastService } from '@bon3/core';
import { isPortalName } from '@bon3/control-validators';
import { PortalManagerApiService } from '../../services/portal-manager-api.service';
import { PortalForm } from './portal-form';

describe('New portal branding and identity', () => {
   const api = {
      uploadLogo: vi.fn(async (_target: string, _file: File) => ({
         key: 'logo-id'
      })),
      uploadFavicon: vi.fn(async (_target: string, _file: File) => ({
         key: 'favicon-id'
      })),
      assetUrl: () => null,
      save: vi.fn()
   };

   beforeEach(() => {
      vi.clearAllMocks();
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale: 'en' }) }
            },
            {
               provide: ToastService,
               useValue: { success: vi.fn(), error: vi.fn() }
            },
            { provide: PortalManagerApiService, useValue: api }
         ]
      });
   });

   function create() {
      const fixture = TestBed.createComponent(PortalForm);
      fixture.componentRef.setInput('catalog', [{ portalName: 'existing' }]);
      fixture.componentRef.setInput('ready', true);
      fixture.componentRef.setInput('portal', null);
      fixture.componentRef.setInput('widgets', []);
      fixture.detectChanges();
      return fixture;
   }

   it('blocks existing and invalid names and rejects submits without a fresh catalog', async () => {
      const fixture = create();
      const page = fixture.componentInstance;
      page.form.controls.displayName.setValue('Demo');
      for (const value of ['EXISTING', 'default', 'x', 'a'.repeat(65)]) {
         page.form.controls.portalName.setValue(value);
         expect(page.form.valid).toBe(false);
         await page.save();
      }
      page.form.controls.portalName.setValue('demo');
      expect(page.form.valid).toBe(true);
      fixture.componentRef.setInput('ready', false);
      fixture.detectChanges();
      await page.save();
      expect(api.save).not.toHaveBeenCalled();
      expect(
         fixture.nativeElement.querySelector('input[type=file]').disabled
      ).toBe(true);
   });

   it('uploads both assets under an isolated draft and saves their returned keys', async () => {
      const fixture = create();
      const page = fixture.componentInstance;
      page.form.controls.portalName.setValue('existing');
      page.form.controls.displayName.setValue('Demo');
      const node: HTMLElement = fixture.nativeElement;
      const file = new File(['image'], 'brand.png', { type: 'image/png' });
      fixture.detectChanges();
      for (const picker of node.querySelectorAll<HTMLInputElement>(
         'input[type=file]'
      )) {
         expect(picker.disabled).toBe(false);
         Object.defineProperty(picker, 'files', { value: [file] });
         picker.dispatchEvent(new Event('change'));
      }
      await fixture.whenStable();
      const draft = page.draftName;
      expect(isPortalName(draft)).toBe(true);
      expect(draft).not.toBe('demo');
      expect(draft).not.toBe(create().componentInstance.draftName);
      expect(api.uploadLogo).toHaveBeenCalledWith(draft, file);
      expect(api.uploadFavicon).toHaveBeenCalledWith(draft, file);
      page.form.controls.portalName.setValue('demo');
      await page.save();
      expect(api.save).toHaveBeenCalledWith(
         'demo',
         expect.objectContaining({
            branding: expect.objectContaining({
               favicon: 'favicon-id',
               assetKeys: { logo: 'logo-id', favicon: 'favicon-id' }
            })
         })
      );
   });
});
