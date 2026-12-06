import { Directive, output } from '@angular/core';

/**
 * Emits only when the host itself (the modal backdrop) is clicked, never for
 * clicks bubbling from its content. Replaces the template idiom
 * `(click)="$event.target === $event.currentTarget && close()"`, which returns
 * `false` for inner clicks and makes Angular call `preventDefault()`, breaking
 * checkboxes, labels, selects and submit buttons inside the modal.
 */
@Directive({
   selector: '[libBackdropClick]',
   host: { '(click)': 'onClick($event)' }
})
export class BackdropClickDirective {
   readonly libBackdropClick = output<MouseEvent>();

   protected onClick(event: MouseEvent): void {
      if (event.target === event.currentTarget)
         this.libBackdropClick.emit(event);
   }
}
