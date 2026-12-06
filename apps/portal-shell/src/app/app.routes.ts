import { inject } from '@angular/core';
import { RedirectFunction, Route } from '@angular/router';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { lazyPortalAuthGuard } from './guards/portal-auth.guard';
import { lazyPortalIntroGuard } from './guards/portal-intro.guard';
import { lazyPortalAuthFeatureGuard } from './guards/portal-auth-feature.guard';
import { portalRouteContextGuard } from './guards/portal-route-context.guard';

const defaultPortalRedirect: RedirectFunction = () =>
   inject(RuntimeConfigService).portalRoute('dashboard');

export const appRoutes: Route[] = [
   {
      path: 'not-found',
      loadComponent: () => import('./not-found/not-found').then(m => m.NotFound)
   },
   {
      path: 'forbidden',
      loadComponent: () =>
         import('./forbidden/forbidden').then(m => m.Forbidden)
   },
   {
      path: ':portalName/:lang',
      canActivate: [portalRouteContextGuard],
      children: [
         {
            path: 'session-unavailable',
            loadComponent: () =>
               import('@metabase-workspace/shell').then(
                  m => m.SessionUnavailable
               )
         },
         {
            path: 'intro',
            canActivate: [lazyPortalAuthFeatureGuard],
            data: { authFeature: 'introEnabled' },
            loadComponent: () =>
               import('@metabase-workspace/shell').then(m => m.PortalAuthWidget)
         },
         {
            path: 'login',
            canActivate: [lazyPortalIntroGuard, lazyPortalAuthFeatureGuard],
            data: { authFeature: 'loginEnabled' },
            loadComponent: () =>
               import('@metabase-workspace/shell').then(m => m.PortalAuthWidget)
         },
         {
            path: 'register',
            canActivate: [lazyPortalAuthFeatureGuard],
            data: { authFeature: 'registrationEnabled' },
            loadComponent: () =>
               import('@metabase-workspace/shell').then(m => m.PortalAuthWidget)
         },
         {
            path: 'otp',
            canActivate: [lazyPortalAuthFeatureGuard],
            data: { authFeature: 'otpEnabled' },
            loadComponent: () =>
               import('@metabase-workspace/shell').then(m => m.PortalAuthWidget)
         },
         {
            path: 'forgot-password',
            canActivate: [lazyPortalAuthFeatureGuard],
            data: { authFeature: 'passwordResetEnabled' },
            loadComponent: () =>
               import('@metabase-workspace/shell').then(m => m.PortalAuthWidget)
         },
         {
            path: '',
            canActivate: [lazyPortalAuthGuard],
            canActivateChild: [lazyPortalAuthGuard],
            loadChildren: () =>
               import('@metabase-workspace/shell').then(m => m.shellRoutes)
         }
      ]
   },
   {
      path: '',
      pathMatch: 'full',
      redirectTo: defaultPortalRedirect
   },
   {
      path: '**',
      redirectTo: 'not-found'
   }
];
