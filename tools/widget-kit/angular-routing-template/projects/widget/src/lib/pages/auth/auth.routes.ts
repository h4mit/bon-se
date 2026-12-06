import type { Routes } from '@angular/router';
import { AuthComponent } from './auth.component';

export const AUTH_ROUTES: Routes = [
   { path: '', redirectTo: 'login', pathMatch: 'full' },
   { path: 'intro', component: AuthComponent },
   { path: 'login', component: AuthComponent },
   { path: 'otp', component: AuthComponent },
   { path: 'register', component: AuthComponent },
   { path: 'forgot-password', component: AuthComponent },
   { path: '**', redirectTo: 'login' }
];
