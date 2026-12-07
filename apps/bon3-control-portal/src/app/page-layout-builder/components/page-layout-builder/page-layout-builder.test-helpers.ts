import { vi } from 'vitest';
import {
   CONTROL_LOCALIZATION_MESSAGES,
   LOCALIZATION_MESSAGES,
   RuntimeConfigService
} from '@bon3/core';
import {
   ComponentFixture,
   DeferBlockBehavior,
   TestBed
} from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { AdminControlService } from '@bon3/control-client';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import type {
   PageCatalogItem,
   PageLayout
} from '../../types/page-layout-builder.types';
import { provideHttpClient } from '@angular/common/http';
import { PageLayoutBuilder } from './page-layout-builder';
import { provideRouter } from '@angular/router';
import { PageLayoutBuilderApi } from '../../services/page-layout-builder.api';

export const api = {
   portals: vi.fn(() => Promise.resolve([])),
   widgets: vi.fn(() => Promise.resolve([])),
   pages: vi.fn(() => of([] as PageCatalogItem[])),
   layout: vi.fn(() =>
      of({
         layout: 'mobile',
         sections: [],
         draftRevision: 'legacy:1'
      } as PageLayout)
   ),
   uploadIcon: vi.fn(),
   publish: vi.fn((_portal: string, _page: string, _revision: string) =>
      Promise.resolve({ ok: true, version: 2, draftRevision: 'legacy:3' })
   ),
   save: vi.fn(
      (
         _portalName: string,
         _pageName: string,
         _schema: PageLayout,
         _revision: string | null
      ) => Promise.resolve({ ok: true, draftRevision: 'legacy:2' })
   )
};

export const portal = signal('');
export const locale = signal<'fa' | 'en'>('fa');

export async function makeFixture(): Promise<
   ComponentFixture<PageLayoutBuilder>
> {
   vi.clearAllMocks();
   api.layout.mockReset().mockImplementation(() =>
      of({
         layout: 'mobile',
         sections: [],
         draftRevision: 'legacy:1'
      } as PageLayout)
   );
   portal.set('');
   locale.set('fa');
   await TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      imports: [PageLayoutBuilder],
      providers: [
         {
            provide: RuntimeConfigService,
            useValue: {
               config: () => ({ tenantId: '', locale: locale() })
            }
         },
         provideHttpClient(),
         provideRouter([]),
         {
            provide: LOCALIZATION_MESSAGES,
            useValue: CONTROL_LOCALIZATION_MESSAGES
         },
         { provide: PageLayoutBuilderApi, useValue: api },
         {
            provide: AdminControlService,
            useValue: { listServiceCategories: () => of([]) }
         },
         {
            provide: ControlPortalSelectionService,
            useValue: {
               selectedPortalName: portal,
               selectedPortal: () => null,
               setPortals: vi.fn()
            }
         }
      ]
   }).compileComponents();
   const fixture = TestBed.createComponent(PageLayoutBuilder);
   await fixture.whenStable();
   return fixture;
}
