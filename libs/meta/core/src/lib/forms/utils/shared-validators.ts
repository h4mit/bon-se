import {
   AbstractControl,
   ValidationErrors,
   ValidatorFn,
   Validators
} from '@angular/forms';

export class SharedValidators {
   static required = Validators.required;

   static min(minValue: number): ValidatorFn {
      return Validators.min(minValue);
   }

   static cardNumber(): ValidatorFn {
      return (control: AbstractControl): ValidationErrors | null => {
         const raw = (control.value ?? '').toString().replace(/\s+/g, '');
         if (!raw) {
            return null;
         }

         const valid = /^\d{16}$/.test(raw);
         return valid ? null : { cardNumber: true };
      };
   }
}
