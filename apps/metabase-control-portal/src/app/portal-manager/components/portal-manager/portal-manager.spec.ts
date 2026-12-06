import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { convertToParamMap } from '@angular/router';
import { PortalManager } from './portal-manager';
import { PortalManagerApiService } from '../../services/portal-manager-api.service';
import type { PortalItem } from '../../types/portal-manager.types';

describe('PortalManager', () => {
   let fixture: ComponentFixture<PortalManager>;

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [PortalManager],
         providers: [
            {
               // The deployment's runtime configuration (loaded at startup).
               provide: RuntimeConfigService,
               useValue: { config: () => ({ tenantId: '', locale: 'fa' }) }
            },
            provideHttpClient(),
            {
               provide: ActivatedRoute,
               useValue: { snapshot: { paramMap: convertToParamMap({}) } }
            }
         ]
      }).compileComponents();
      fixture = TestBed.createComponent(PortalManager);
      fixture.detectChanges();
   });

   it('creates', () => {
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('requires confirmation before deleting a portal', async () => {
      const api = TestBed.inject(PortalManagerApiService);
      const deleteRequest = vi
         .spyOn(api, 'delete')
         .mockResolvedValue(undefined);
      vi.spyOn(api, 'load').mockResolvedValue({
         portals: [],
         authenticationWidgets: []
      });
      fixture.componentInstance.portals.set([
         { portalName: 'internet-bank', status: 'archived' } as PortalItem
      ]);
      fixture.detectChanges();

      const cardDelete = fixture.nativeElement.querySelector(
         '.card-footer button'
      ) as HTMLButtonElement;
      cardDelete.click();
      fixture.detectChanges();
      expect(deleteRequest).not.toHaveBeenCalled();

      const confirm = fixture.nativeElement.querySelector(
         '.delete-dialog button:last-child'
      ) as HTMLButtonElement;
      confirm.click();
      await fixture.whenStable();
      expect(deleteRequest).toHaveBeenCalledWith('internet-bank');
   });
});
