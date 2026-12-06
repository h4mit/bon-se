import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MultiSelect } from './multi-select';
import type { MultiSelectOption } from '../../types/multi-select.types';

@Component({
   imports: [ReactiveFormsModule, MultiSelect],
   templateUrl: './multi-select.spec.html'
})
class Host {
   readonly options: MultiSelectOption[] = [
      { value: 'metamore', label: 'متامور' },
      { value: 'metapod', label: 'متاپاد', hint: 'metapod' }
   ];
   readonly control = new FormControl<string[]>(['metamore', 'legacy'], {
      nonNullable: true
   });
}

describe('MultiSelect', () => {
   function create() {
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      const select = fixture.debugElement.children[0]
         .componentInstance as MultiSelect;
      return { fixture, host: fixture.componentInstance, select };
   }

   it('shows selected values and keeps unknown ones visible', () => {
      const { select } = create();

      expect(select.chips()).toEqual([
         { value: 'metamore', label: 'متامور', unknown: false },
         { value: 'legacy', label: 'legacy', unknown: true }
      ]);
   });

   it('writes the selection back to the form control', () => {
      const { host, select } = create();

      select.toggle('metapod', true);
      select.toggle('metamore', false);
      select.remove('legacy', new Event('click'));

      expect(host.control.value).toEqual(['metapod']);
   });

   it('filters options by label, key and hint', () => {
      const { select } = create();

      select.query.set('POD');

      expect(select.visibleOptions().map(option => option.value)).toEqual([
         'metapod'
      ]);
   });

   it('cannot change while the control is disabled', () => {
      const { fixture, host, select } = create();
      host.control.disable();
      fixture.detectChanges();

      select.remove('metamore', new Event('click'));
      select.toggleOpen(document.createElement('div'));

      expect(host.control.value).toEqual(['metamore', 'legacy']);
      expect(select.open()).toBe(false);
   });
});
