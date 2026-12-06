import { Route } from '@angular/router';
import { Transfers } from './transfers/transfers';

export const transfersRoutes: Route[] = [{ path: '**', component: Transfers }];
