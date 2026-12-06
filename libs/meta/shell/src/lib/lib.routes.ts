import { Route } from '@angular/router';
import { Shell } from './components/shell/shell';
import { featureEnabledGuard } from '@metabase-workspace/meta/core';
import { serviceMenuAccessGuard } from './service-menu/guards/service-menu-access.guard';
import { portalPageAccessGuard } from './portal-page/guards/portal-page-access.guard';
import { kycGuard } from './guards/kyc.guard';
import { dashboardRefreshGuard } from './guards/dashboard-refresh.guard';
import { personalityOnboardingGuard } from './guards/personality-onboarding.guard';

export const shellRoutes: Route[] = [
   {
      path: '',
      component: Shell,
      canActivateChild: [personalityOnboardingGuard],
      children: [
         {
            path: '',
            pathMatch: 'full',
            redirectTo: 'dashboard'
         },
         {
            path: 'dashboard',
            canMatch: [featureEnabledGuard('dashboard')],
            canActivate: [dashboardRefreshGuard],
            // Widgets route inside the dashboard (`dashboard/**`); returning
            // from such a flow (e.g. KYC) must re-check the viewer.
            runGuardsAndResolvers: 'always',
            loadChildren: () =>
               import('@metabase-workspace/meta/features/dashboard').then(
                  m => m.dashboardRoutes
               )
         },
         {
            path: 'transfers',
            canMatch: [featureEnabledGuard('transfers')],
            canActivate: [kycGuard],
            loadChildren: () =>
               import('@metabase-workspace/meta/features/transfers').then(
                  m => m.transfersRoutes
               )
         },
         {
            path: 'pwa-config',
            canMatch: [featureEnabledGuard('pwa-config')],
            loadComponent: () =>
               import('./pwa-config/components/pwa-config/pwa-config').then(
                  m => m.PwaConfig
               )
         },
         {
            path: 'settings',
            canMatch: [featureEnabledGuard('settings')],
            loadComponent: () =>
               import('./global-settings/global-settings.widget').then(
                  m => m.GlobalSettingsWidget
               )
         },
         {
            path: 'services/:serviceKey',
            canActivate: [serviceMenuAccessGuard, kycGuard],
            children: [
               {
                  path: '**',
                  loadComponent: () =>
                     import('./external-service-page/external-service-page').then(
                        m => m.ExternalServicePage
                     )
               }
            ]
         },
         {
            path: 'kyc-required',
            loadComponent: () =>
               import('./kyc-required/kyc-required').then(m => m.KycRequired)
         },
         {
            path: 'kyc-level-forbidden',
            data: { kycAccess: 'level-forbidden' },
            loadComponent: () =>
               import('./kyc-required/kyc-required').then(m => m.KycRequired)
         },
         {
            path: 'page-forbidden',
            loadComponent: () =>
               import('./page-forbidden/page-forbidden').then(
                  m => m.PageForbidden
               )
         },
         {
            path: 'pages/:pagePath',
            canActivate: [portalPageAccessGuard],
            children: [
               {
                  path: '**',
                  loadComponent: () =>
                     import('./portal-page/components/portal-page/portal-page').then(
                        m => m.PortalPage
                     )
               }
            ]
         },
         {
            path: ':pagePath',
            canActivate: [portalPageAccessGuard],
            children: [
               {
                  path: '**',
                  loadComponent: () =>
                     import('./portal-page/components/portal-page/portal-page').then(
                        m => m.PortalPage
                     )
               }
            ]
         }
      ]
   }
];
