import type { ValidationMessageToken } from '../types/validation-messages.types';
import { ValidationErrors } from '@angular/forms';

export function getValidationMessageToken(
   errors: ValidationErrors | null | undefined
): ValidationMessageToken | null {
   if (!errors) {
      return null;
   }

   const firstKey = Object.keys(errors)[0];
   if (!firstKey) {
      return null;
   }

   switch (firstKey) {
      case 'required':
         return { key: 'validation.required' };
      case 'minlength':
         return {
            key: 'validation.minlength',
            params: {
               requiredLength: extractNumeric(
                  errors[firstKey],
                  'requiredLength',
                  0
               )
            }
         };
      case 'maxlength':
         return {
            key: 'validation.maxlength',
            params: {
               requiredLength: extractNumeric(
                  errors[firstKey],
                  'requiredLength',
                  0
               )
            }
         };
      case 'min':
         return {
            key: 'validation.min',
            params: { min: extractNumeric(errors[firstKey], 'min', 0) }
         };
      case 'max':
         return {
            key: 'validation.max',
            params: { max: extractNumeric(errors[firstKey], 'max', 0) }
         };
      case 'email':
         return { key: 'validation.email' };
      case 'pattern':
         return { key: 'validation.pattern' };
      case 'cardNumber':
         return { key: 'validation.cardNumber' };
      default:
         return { key: 'validation.invalid' };
   }
}

function extractNumeric(
   source: unknown,
   field: string,
   fallback: number
): number {
   if (!source || typeof source !== 'object') {
      return fallback;
   }

   const value = (source as Record<string, unknown>)[field];
   return typeof value === 'number' ? value : fallback;
}
