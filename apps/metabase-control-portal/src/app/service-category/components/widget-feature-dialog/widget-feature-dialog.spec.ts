import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AdminControlService } from '@metabase-workspace/control/client';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { ToastService } from '@metabase-workspace/meta/core';
import { PageLayoutBuilderApi } from '../../../page-layout-builder/services/page-layout-builder.api';
import { WidgetFeatureDialog } from './widget-feature-dialog';

describe('WidgetFeatureDialog', () => {
   let fixture: ComponentFixture<WidgetFeatureDialog>;
   let component: WidgetFeatureDialog;

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [WidgetFeatureDialog],
         providers: [
            {
               provide: AdminControlService,
               useValue: {
                  listWidgetReleases: () =>
                     of([
                        {
                           widgetId: 'widget-profile-0.2.3',
                           version: '0.2.3',
                           elementTag: 'widget-profile',
                           buildUrl: '/profile.js',
                           integrity: 'sha384-test',
                           channel: 'stable',
                           status: 'active',
                           rolloutPercent: 100,
                           kind: 'content'
                        }
                     ])
               }
            },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            },
            {
               provide: PageLayoutBuilderApi,
               useValue: {
                  uploadIcon: vi.fn(async () => ({
                     key: 'contacts-icon-key',
                     url: '/api/assets/contacts-icon-key'
                  }))
               }
            },
            {
               provide: ToastService,
               useValue: { success: vi.fn(), error: vi.fn() }
            }
         ]
      }).compileComponents();

      fixture = TestBed.createComponent(WidgetFeatureDialog);
      component = fixture.componentInstance;
      fixture.componentRef.setInput('portalName', 'metabank');
      fixture.componentRef.setInput('nextOrder', 30);
      component.open.set(true);
      fixture.detectChanges();
      await fixture.whenStable();
   });

   it('creates a normalized service item for a widget feature', () => {
      const added = vi.fn();
      component.added.subscribe(added);
      component.form.setValue({
         labelFa: 'مخاطبین',
         labelEn: 'Contacts',
         icon: 'CONTACTS',
         route: 'profile/contacts',
         releaseIndex: 0
      });

      component.save();

      expect(added).toHaveBeenCalledWith(
         expect.objectContaining({
            route: 'profile/contacts',
            widgetId: 'widget-profile-0.2.3',
            widgetVersion: '0.2.3',
            labelFa: 'مخاطبین',
            order: 30
         })
      );
   });

   it('rejects a top-level page route', () => {
      const added = vi.fn();
      component.added.subscribe(added);
      component.form.patchValue({
         labelFa: 'پروفایل',
         labelEn: 'Profile',
         route: 'profile',
         releaseIndex: 0
      });

      component.save();

      expect(added).not.toHaveBeenCalled();
      expect(component.form.controls.route.invalid).toBe(true);
   });

   it('uploads a static icon through the parent page and stores its asset key', async () => {
      component.form.controls.route.setValue('profile/contacts');
      const input = document.createElement('input');
      Object.defineProperty(input, 'files', {
         value: [new File(['icon'], 'contacts.png', { type: 'image/png' })]
      });

      await component.uploadIcon({ target: input } as unknown as Event);

      expect(
         TestBed.inject(PageLayoutBuilderApi).uploadIcon
      ).toHaveBeenCalledWith(
         'metabank',
         'profile',
         expect.objectContaining({ name: 'contacts.png' })
      );
      expect(component.form.controls.icon.value).toBe('contacts-icon-key');
      expect(component.iconPreviewUrl()).toBe('/api/assets/contacts-icon-key');
   });

   it('edits an existing service while preserving its contract fields', () => {
      const updated = vi.fn();
      component.updated.subscribe(updated);
      component.edit({
         key: 'contacts',
         route: 'profile/contacts',
         widgetId: 'widget-profile-0.2.3',
         widgetVersion: '0.2.3',
         widgetBuildUrl: '',
         widgetElementTag: '',
         labelFa: 'مخاطبین',
         labelEn: 'Contacts',
         icon: 'BOX',
         order: 40,
         rolloutMode: 'stable',
         methods: ['GET'],
         queryParams: ['source'],
         visibleRoles: ['customer'],
         visibleUsers: [],
         requiredPermissions: ['contacts.read'],
         channels: ['web'],
         isActive: true,
         isDisabled: true,
         isComingSoon: false
      });
      component.form.patchValue({ labelFa: 'دفترچه مخاطبین' });

      component.save();

      expect(updated).toHaveBeenCalledWith(
         expect.objectContaining({
            key: 'contacts',
            labelFa: 'دفترچه مخاطبین',
            order: 40,
            queryParams: ['source'],
            requiredPermissions: ['contacts.read'],
            isDisabled: true,
            isComingSoon: false
         })
      );
      expect(component.open()).toBe(false);
   });
});
