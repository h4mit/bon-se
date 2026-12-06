import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { MetabasePageActionBar } from '@metabase-workspace/control/client';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { describe, expect, it } from 'vitest';
import { PageActionBar } from './page-action-bar';

describe('PageActionBar', () => {
   function create(
      actionBar: MetabasePageActionBar,
      logoUrls: Record<string, string> = {}
   ) {
      TestBed.configureTestingModule({
         imports: [PageActionBar],
         providers: [
            provideRouter([]),
            {
               provide: RuntimeConfigService,
               useValue: {
                  viewer: () => 'anonymous',
                  config: signal({
                     branding: { displayName: 'متابانک', logoUrls }
                  })
               }
            }
         ]
      });
      const fixture = TestBed.createComponent(PageActionBar);
      fixture.componentRef.setInput('actionBar', actionBar);
      fixture.detectChanges();
      const header = (fixture.nativeElement as HTMLElement).querySelector(
         'teyf-app-header'
      ) as (HTMLElement & { heading?: string; scrollMode?: string }) | null;
      return { fixture, header };
   }

   it('renders the configured title in the Teyf header', () => {
      const { header } = create({ title: 'داشبورد' });

      expect(header?.heading).toBe('داشبورد');
   });

   it('hides on scroll unless the bar is fixed', () => {
      expect(create({ title: 'a' }).header?.scrollMode).toBe('hide');
      TestBed.resetTestingModule();
      expect(create({ title: 'a', fixed: true }).header?.scrollMode).toBe(
         'elevate'
      );
   });

   it('groups the actions at the end, the right one next to the title', () => {
      const { header } = create({
         left: { iconUrl: '/icons/bell.svg', pageName: 'notification' },
         right: { iconUrl: '/icons/support.svg', pageName: 'ticketing' }
      });
      const group = header?.querySelector('[slot="end"]');

      expect(
         [...(group?.querySelectorAll('a') ?? [])].map(link =>
            link.getAttribute('href')
         )
      ).toEqual(['/ticketing', '/notification']);
   });

   it('skips an action without an icon or a target page', () => {
      const { header } = create({ left: { iconUrl: '/icons/a.svg' } });

      expect(header?.querySelectorAll('a')).toHaveLength(0);
   });

   it('shows the portal logo at the start next to the title', () => {
      const { header } = create(
         { title: 'داشبورد' },
         { sidebar: '/brand/logo.svg' }
      );
      const logo = header?.querySelector('img[slot="start"]');

      expect(logo?.getAttribute('alt')).toBe('متابانک');
      expect(header?.heading).toBe('داشبورد');
   });

   it('leaves the start empty when the portal has no logo', () => {
      const { header } = create({ title: 'داشبورد' });

      expect(header?.querySelector('[slot="start"]')).toBeNull();
   });

   it('puts the page logo at the start instead of the portal logo', () => {
      const { header } = create(
         { title: 'داشبورد', logo: { url: '/brand/page.svg', type: 'static' } },
         { sidebar: '/brand/logo.svg' }
      );
      const start = header?.querySelector('[slot="start"]');

      expect(start?.tagName.toLowerCase()).toBe('lib-action-bar-media');
      expect(start?.querySelector('img')?.getAttribute('src')).toContain(
         '/brand/page.svg'
      );
   });

   it('links the page logo to its configured target page', () => {
      const { header } = create({
         logo: {
            url: '/brand/page.svg',
            type: 'static',
            pageName: 'dashboard'
         }
      });
      const link = header?.querySelector('a[slot="start"]');

      expect(link?.getAttribute('href')).toBe('/dashboard');
      expect(link?.querySelector('lib-action-bar-media')).not.toBeNull();
   });

   it('shows a badge on a shortcut that has one', () => {
      const { header } = create({
         left: {
            iconUrl: '/icons/bell.svg',
            pageName: 'notification',
            badge: {
               source: 'intent',
               key: 'notifications.unread',
               style: 'dot'
            }
         },
         right: { iconUrl: '/icons/support.svg', pageName: 'ticketing' }
      });
      const links = [...(header?.querySelectorAll('a') ?? [])];

      expect(links[0].querySelector('lib-action-bar-badge')).toBeNull();
      expect(links[1].querySelector('lib-action-bar-badge')).not.toBeNull();
   });
});
