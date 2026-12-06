import { registerLocaleData } from '@angular/common';
import localeFa from '@angular/common/locales/fa';
import {
   makeEnvironmentProviders,
   type EnvironmentProviders
} from '@angular/core';

let localeDataRegistered = false;

export function provideBon3LocaleData(): EnvironmentProviders {
   if (!localeDataRegistered) {
      registerLocaleData(localeFa, 'fa');
      registerLocaleData(localeFa, 'fa-IR');
      localeDataRegistered = true;
   }
   return makeEnvironmentProviders([]);
}
