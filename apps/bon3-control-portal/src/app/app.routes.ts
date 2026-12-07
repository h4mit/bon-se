import { serviceRoutes } from './services.routes';
import { Route } from '@angular/router';
import {
   controlAuthGuard,
   controlSessionGuard,
   controlSetupGuard,
   controlSetupPendingGuard
} from './auth/guards/control-auth.guard';
import { controlPermissionGuard } from './auth/guards/control-permission.guard';
import { controlPortalGuard } from './auth/guards/control-portal.guard';

export const appRoutes: Route[] = [
   {
      path: '',
      pathMatch: 'full',
      redirectTo: 'login'
   },
   {
      path: 'login',
      canActivate: [controlSetupPendingGuard],
      loadComponent: () => import('./login/login').then(m => m.Login)
   },
   {
      path: 'setup',
      canActivate: [controlSetupGuard],
      loadComponent: () => import('./setup/setup').then(m => m.Setup)
   },
   {
      path: 'change-password',
      canActivate: [controlSessionGuard],
      loadComponent: () =>
         import('./change-password/change-password').then(m => m.ChangePassword)
   },
   {
      path: '',
      canActivate: [controlAuthGuard],
      loadComponent: () =>
         import('./control-shell/components/control-shell/control-shell').then(
            m => m.ControlShell
         ),
      children: [
         {
            path: 'dashboard',
            canActivate: [
               controlPortalGuard,
               controlPermissionGuard('pages.read')
            ],
            loadComponent: () =>
               import('./dashboard/dashboard').then(m => m.Dashboard)
         },
         {
            path: 'users',
            canActivate: [controlPermissionGuard('users.read')],
            loadComponent: () =>
               import('./control-users/control-users').then(m => m.ControlUsers)
         },
         {
            path: 'audit',
            canActivate: [controlPermissionGuard('admin.manage')],
            loadComponent: () => import('./audit/history').then(m => m.History)
         },
         { path: 'services', children: serviceRoutes }
      ]
   },
   {
      path: '**',
      redirectTo: 'login'
   }
];
