import type { BankFeature } from '../types/bank-feature.types';
import { InjectionToken, Provider } from '@angular/core';

export const BANK_FEATURES = new InjectionToken<BankFeature[]>('BANK_FEATURES');

export function provideBankFeature(feature: BankFeature): Provider {
   return {
      provide: BANK_FEATURES,
      multi: true,
      useValue: feature
   };
}
