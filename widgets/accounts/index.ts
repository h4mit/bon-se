import { provideZonelessChangeDetection } from '@angular/core';
import { BankAccounts } from './accounts';
import type { BankRuntime } from './types/bank.types';

declare const __BON3_BANK_RELEASE__: string;

const runtime = (window as Window & { Bon3WidgetRuntime?: BankRuntime })
   .Bon3WidgetRuntime;
if (runtime?.version !== '3.0.0')
   throw new Error('Bon3 widget runtime 3.0.0 is required');
export const ready = runtime.registerWidget(
   `bon3-bank-accounts-${__BON3_BANK_RELEASE__}`,
   'b3w-bon3-bank-accounts',
   BankAccounts,
   {
      providers: [provideZonelessChangeDetection()]
   }
);
