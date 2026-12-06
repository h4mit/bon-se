import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import type { PageActionBar } from '../../types/page-layout-builder.types';
import { createPageLayoutForm } from '../../utils/page-layout-builder.form';
import { PageActionBarPreview } from './page-action-bar-preview';

describe('PageActionBarPreview', () => {
   function create(actionBar: PageActionBar) {
      const form = createPageLayoutForm(new FormBuilder());
      form.patchValue({ hasActionBar: true, actionBar });
      TestBed.configureTestingModule({
         providers: [
            {
               provide: PageLayoutBuilderStore,
               useValue: { form, pages: () => [], text: () => '' }
            }
         ]
      });
      const fixture = TestBed.createComponent(PageActionBarPreview);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      return { fixture, form, host };
   }

   it('lays out logo, title and shortcuts like the portal header', () => {
      const { host } = create({
         title: 'داشبورد',
         logo: { url: '/brand/logo.svg', type: 'static' },
         left: { iconUrl: '/bell.svg', pageName: 'notification' },
         right: { iconUrl: '/support.svg', pageName: 'ticketing' }
      });

      expect(
         host.querySelector('.ab-zone--start img')?.getAttribute('src')
      ).toContain('/brand/logo.svg');
      expect(host.querySelector('.ab-title')?.textContent?.trim()).toBe(
         'داشبورد'
      );
      expect(
         [...host.querySelectorAll('.ab-zone--end .ab-action img')].map(img =>
            img.getAttribute('src')
         )
      ).toEqual([
         expect.stringContaining('/support.svg'),
         expect.stringContaining('/bell.svg')
      ]);
   });

   it('opens the logo editor from the empty logo slot', () => {
      const { fixture, host } = create({});

      (host.querySelector('.ab-logo') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(
         host.querySelector('mcp-page-action-bar-logo-dialog')
      ).not.toBeNull();
   });

   it('removes the logo and marks the page as changed', () => {
      const { fixture, form, host } = create({
         title: 'داشبورد',
         logo: { url: '/brand/logo.svg', type: 'static' }
      });

      (
         host.querySelector('.ab-zone--start .ab-remove') as HTMLButtonElement
      ).click();
      fixture.detectChanges();

      expect(form.controls.actionBar.value).toEqual({ title: 'داشبورد' });
      expect(form.dirty).toBe(true);
      expect(host.querySelector('.ab-zone--start img')).toBeNull();
   });

   it('shows a sample badge on a shortcut with a badge', () => {
      const { host } = create({
         left: {
            iconUrl: '/bell.svg',
            pageName: 'notification',
            badge: {
               source: 'intent',
               key: 'notifications.unread',
               style: 'count'
            }
         }
      });

      expect(host.querySelector('.ab-badge--count')?.textContent).toBe('۳');
   });
});
