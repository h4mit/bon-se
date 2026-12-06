import { TestBed } from '@angular/core/testing';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { PageLayout } from '@metabase-workspace/meta/portal-runtime';
import { Transfers } from './transfers';

@Component({
   selector: 'lib-page-layout',
   changeDetection: ChangeDetectionStrategy.OnPush,
   templateUrl: './transfers.spec.html'
})
class PageLayoutStub {}

describe('Transfers', () => {
   it('renders the remote transfer page host', async () => {
      await TestBed.configureTestingModule({ imports: [Transfers] })
         .overrideComponent(Transfers, {
            remove: { imports: [PageLayout] },
            add: { imports: [PageLayoutStub] }
         })
         .compileComponents();
      const fixture = TestBed.createComponent(Transfers);
      fixture.detectChanges();
      expect(
         fixture.nativeElement.querySelector('lib-page-layout')
      ).toBeTruthy();
   });
});
