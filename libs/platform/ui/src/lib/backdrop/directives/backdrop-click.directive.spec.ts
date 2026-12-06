import { TestBed } from '@angular/core/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { BackdropClickDirective } from './backdrop-click.directive';

@Component({
   templateUrl: './backdrop-click.directive.spec.html',
   imports: [BackdropClickDirective],
   changeDetection: ChangeDetectionStrategy.OnPush
})
class HostComponent {
   readonly closed = signal(0);
}

describe('BackdropClickDirective', () => {
   function setup() {
      const fixture = TestBed.createComponent(HostComponent);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      return {
         host: fixture.componentInstance,
         backdrop: root.querySelector<HTMLElement>('.backdrop')!,
         checkbox: root.querySelector<HTMLInputElement>('input')!
      };
   }

   it('emits when the backdrop itself is clicked', () => {
      const { host, backdrop } = setup();
      backdrop.click();
      expect(host.closed()).toBe(1);
   });

   it('ignores inner clicks without cancelling their default action', () => {
      const { host, checkbox } = setup();
      checkbox.click();
      expect(host.closed()).toBe(0);
      expect(checkbox.checked).toBe(true);
   });
});
