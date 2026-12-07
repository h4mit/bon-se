import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LocalizationService } from '@bon3/core';
import { Bon3Field } from '@bon3/design-system/angular/field';
import { PasswordInput } from './password-input';

@Component({
   imports: [Bon3Field, PasswordInput],
   templateUrl: './password-input.fixture.html'
})
class PasswordForm {
   submissions = 0;
}

describe('PasswordInput', () => {
   it('toggles each projected field independently and preserves its form contracts', async () => {
      TestBed.configureTestingModule({
         imports: [PasswordForm],
         providers: [
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
      const fixture = TestBed.createComponent(PasswordForm);
      await fixture.whenStable();
      const host: HTMLElement = fixture.nativeElement;
      const fields = Array.from(host.querySelectorAll('input'));
      const buttons = Array.from(host.querySelectorAll('button'));
      expect(buttons.map(b => b.getAttribute('aria-controls'))).toEqual([
         'first',
         'second'
      ]);
      expect(buttons.map(b => b.getAttribute('aria-description'))).toEqual([
         'Current password',
         'Confirmation'
      ]);
      expect(buttons.map(b => b.type)).toEqual(['button', 'button']);
      fields[1].value = 'synthetic-password';
      buttons[1].click();
      await fixture.whenStable();
      expect(fields.map(f => f.type)).toEqual(['password', 'text']);
      expect(buttons.map(b => b.getAttribute('aria-pressed'))).toEqual([
         'false',
         'true'
      ]);
      expect(fields[1].autocomplete).toBe('new-password');
      expect(fields[1].spellcheck).toBe(false);
      buttons[0].click();
      buttons[1].click();
      await fixture.whenStable();
      expect(fields.map(f => f.type)).toEqual(['text', 'password']);
      expect(fields[1].value).toBe('synthetic-password');
      fields[1].focus();
      const first: PasswordInput = fixture.debugElement.query(
         By.directive(PasswordInput)
      ).componentInstance;
      first.mask();
      await fixture.whenStable();
      expect(fields.map(f => f.type)).toEqual(['password', 'password']);
      expect(fields[1].value).toBe('synthetic-password');
      expect(document.activeElement).toBe(fields[1]);
      expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
      expect(fixture.componentInstance.submissions).toBe(0);
   });
});
