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
      { value: 'services', label: 'متامور' },
      { value: 'keycloak', label: 'Keycloak', hint: 'keycloak' }
   ];
   readonly control = new FormControl<string[]>(['services', 'legacy'], {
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
         { value: 'services', label: 'متامور', unknown: false },
         { value: 'legacy', label: 'legacy', unknown: true }
      ]);
   });

   it('writes the selection back to the form control', () => {
      const { host, select } = create();

      select.toggle('keycloak', true);
      select.toggle('services', false);
      select.remove('legacy', new Event('click'));

      expect(host.control.value).toEqual(['keycloak']);
   });

   it('filters options by label, key and hint', () => {
      const { select } = create();

      select.query.set('CLOAK');

      expect(select.visibleOptions().map(option => option.value)).toEqual([
         'keycloak'
      ]);
   });

   it('cannot change while the control is disabled', () => {
      const { fixture, host, select } = create();
      host.control.disable();
      fixture.detectChanges();

      select.remove('services', new Event('click'));
      select.toggleOpen(document.createElement('div'));

      expect(host.control.value).toEqual(['services', 'legacy']);
      expect(select.open()).toBe(false);
   });
});
