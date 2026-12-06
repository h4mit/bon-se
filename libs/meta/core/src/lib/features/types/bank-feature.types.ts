import { Route } from '@angular/router';

export interface BankFeature {
   id: string;
   navLabelKey: string;
   route: Route;
   order?: number;
}
