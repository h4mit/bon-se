import { Route } from '@angular/router';
import { Dashboard } from './dashboard/dashboard';

export const dashboardRoutes: Route[] = [{ path: '**', component: Dashboard }];
