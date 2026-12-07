import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom, Subject } from 'rxjs';
import { RuntimeConfigService, ToastService } from '@bon3/core';
import { PortalManager } from './portal-manager';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import { PortalManagerApiService } from '../../services/portal-manager-api.service';
import type { PortalItem } from '../../types/portal-manager.types';

function item(name: string): PortalItem {
   return {
      portalName: name,
      displayName: name.toUpperCase(),
      portalType: 'retail',
      status: 'active',
      supportedLanguages: ['fa', 'en'],
      channels: ['web'],
      domains: []
   };
}

describe('Portal editor navigation', () => {
   let catalog: PortalItem[];
   const load = vi.fn(async () => ({
      portals: catalog,
      authenticationWidgets: []
   }));
   const save = vi.fn(async (_name: string, value: PortalItem) => {
      catalog = [...catalog, value];
   });

   beforeEach(() => {
      catalog = [item('first'), item('second')];
      load.mockClear();
      save.mockClear();
      TestBed.configureTestingModule({
         providers: [
            provideRouter([
               {
                  path: 'services',
                  children: [
                     { path: 'portals/new', component: PortalManager },
                     { path: 'portals/:portalName', component: PortalManager },
                     { path: 'portals', component: PortalManager }
                  ]
               }
            ]),
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale: 'fa' }) }
            },
            {
               provide: ToastService,
               useValue: { success: vi.fn(), error: vi.fn() }
            },
            {
               provide: PortalManagerApiService,
               useValue: {
                  load,
                  save,
                  assetUrl: () => null,
                  delete: async (name: string) => {
                     catalog = catalog.filter(
                        portal => portal.portalName !== name
                     );
                  }
               }
            }
         ]
      });
   });

   function input(
      harness: RouterTestingHarness,
      key: string
   ): HTMLInputElement {
      harness.detectChanges();
      const element =
         harness.routeNativeElement?.querySelector<HTMLInputElement>(
            `[formcontrolname="${key}"]`
         );
      if (!element) throw new Error(`Missing portal field: ${key}`);
      return element;
   }

   function fill(element: HTMLInputElement, value: string): void {
      element.value = value;
      element.dispatchEvent(new Event('input', { bubbles: true }));
   }

   it('refreshes shared selection when the first active portal is created and deleted', async () => {
      catalog = [];
      const selection = TestBed.inject(ControlPortalSelectionService);
      const harness = await RouterTestingHarness.create(
         '/services/portals/new'
      );
      fill(input(harness, 'portalName'), 'third');
      fill(input(harness, 'displayName'), 'Third');
      const form = harness.routeNativeElement?.querySelector('form');
      expect(form).toBeTruthy();
      form?.dispatchEvent(
         new Event('submit', { bubbles: true, cancelable: true })
      );
      await vi.waitFor(() => {
         expect(TestBed.inject(Router).url).toBe('/services/portals/third');
         expect(input(harness, 'portalName').disabled).toBe(true);
      });
      expect(input(harness, 'portalName').value).toBe('third');
      expect(input(harness, 'displayName').value).toBe('Third');
      expect(save).toHaveBeenCalledTimes(1);
      expect(selection.selectedPortal()?.displayName).toBe('Third');
      await harness.navigateByUrl('/services/portals');
      harness.detectChanges();
      harness.routeNativeElement
         ?.querySelector<HTMLButtonElement>('.card-footer button')
         ?.click();
      harness.detectChanges();
      harness.routeNativeElement
         ?.querySelector<HTMLButtonElement>('.delete-dialog button:last-child')
         ?.click();
      await vi.waitFor(() => expect(selection.portals()).toEqual([]));
      expect(selection.selectedPortalName()).toBe('');
   });

   it('ignores a delayed first edit load after switching to a second portal', async () => {
      const older = new Subject<{
         portals: PortalItem[];
         authenticationWidgets: [];
      }>();
      const harness = await RouterTestingHarness.create(
         '/services/portals/first'
      );
      expect(input(harness, 'portalName').value).toBe('first');
      load.mockReturnValueOnce(firstValueFrom(older));
      await harness.navigateByUrl('/services/portals/second');
      await harness.navigateByUrl('/services/portals/first');
      older.next({ portals: [item('second')], authenticationWidgets: [] });
      await harness.fixture.whenStable();
      expect(input(harness, 'portalName').value).toBe('first');
      expect(input(harness, 'displayName').value).toBe('FIRST');
   });
});
