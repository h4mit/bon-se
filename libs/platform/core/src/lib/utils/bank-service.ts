import type { BankServicePlugin } from '../types/bank-service.types';
import { InjectionToken, Provider } from '@angular/core';

export const BANK_SERVICE_PLUGINS = new InjectionToken<BankServicePlugin[]>(
   'BANK_SERVICE_PLUGINS'
);

export function provideBankServicePlugin(plugin: BankServicePlugin): Provider {
   return {
      provide: BANK_SERVICE_PLUGINS,
      multi: true,
      useValue: plugin
   };
}
