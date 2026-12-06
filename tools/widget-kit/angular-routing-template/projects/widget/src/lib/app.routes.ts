import type { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { DetailComponent } from './pages/detail/detail.component';

export const APP_ROUTES: Routes = [
   { path: '', component: HomeComponent },
   { path: 'detail', component: DetailComponent },
   { path: '**', redirectTo: '' }
];
