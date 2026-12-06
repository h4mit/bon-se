import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminControlService } from '@metabase-workspace/control/client';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { throwError } from 'rxjs';
import { WidgetReleaseRegistry } from './widget-release-registry';

const admin = {
   listWidgetReleases: vi.fn(() => of([])),
   uploadWidgetArtifact: vi.fn(),
   upsertWidgetRelease: vi.fn(() => of({ ok: true })),
   setWidgetReleaseChannel: vi.fn(() => of({ ok: true })),
   setWidgetReleaseStatus: vi.fn(() => of({ ok: true })),
   deleteWidgetRelease: vi.fn(() => of({ ok: true }))
};

const i18n = { t: (key: string) => key };

describe('WidgetReleaseRegistry', () => {
   let component: WidgetReleaseRegistry;
   let fixture: ComponentFixture<WidgetReleaseRegistry>;

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [WidgetReleaseRegistry],
         providers: [
            { provide: AdminControlService, useValue: admin },
            { provide: LocalizationService, useValue: i18n },
            provideHttpClient(),
            provideRouter([])
         ]
      }).compileComponents();
      fixture = TestBed.createComponent(WidgetReleaseRegistry);
      component = fixture.componentInstance;
      await fixture.whenStable();
   });

   it('should create', () => {
      expect(component).toBeTruthy();
   });

   it('shows the stable authentication reference error on delete', async () => {
      admin.deleteWidgetRelease.mockReturnValueOnce(
         throwError(
            () =>
               new HttpErrorResponse({
                  status: 400,
                  error: { code: 'widget_used_for_authentication' }
               })
         )
      );
      component.itemToDelete.set({
         widgetId: 'portal-auth',
         version: '1.0.0'
      } as never);

      await component.confirmDelete({ close: vi.fn() } as never);

      expect(component.errorKey()).toBe(
         'control.widgets.error.used_for_authentication'
      );
   });
});
