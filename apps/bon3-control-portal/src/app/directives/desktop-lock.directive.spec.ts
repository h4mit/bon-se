import { TestBed } from '@angular/core/testing';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { DesktopLockDirective } from './desktop-lock.directive';

@Component({
   templateUrl: './desktop-lock.directive.spec.html',
   imports: [DesktopLockDirective],
   changeDetection: ChangeDetectionStrategy.OnPush
})
class HostComponent {}

describe('DesktopLockDirective', () => {
   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [HostComponent]
      }).compileComponents();
   });

   it('creates on host element', () => {
      const fixture = TestBed.createComponent(HostComponent);
      fixture.detectChanges();
      expect(fixture.componentInstance).toBeTruthy();
   });
});
