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
            path: 'services',
            children: [
               {
                  path: '',
                  pathMatch: 'full',
                  redirectTo: 'registry'
               },
               {
                  path: 'registry',
                  canActivate: [controlPermissionGuard('admin.manage')],
                  loadComponent: () =>
                     import('./services-registry/components/services-registry/services-registry').then(
                        m => m.ServicesRegistry
                     )
               },
               {
                  path: 'portals/new',
                  canActivate: [controlPermissionGuard('admin.manage')],
                  loadComponent: () =>
                     import('./portal-manager/components/portal-manager/portal-manager').then(
                        m => m.PortalManager
                     )
               },
               {
                  path: 'portals/:portalName',
                  canActivate: [controlPermissionGuard('admin.manage')],
                  loadComponent: () =>
                     import('./portal-manager/components/portal-manager/portal-manager').then(
                        m => m.PortalManager
                     )
               },
               {
                  path: 'portals',
                  canActivate: [controlPermissionGuard('admin.manage')],
                  loadComponent: () =>
                     import('./portal-manager/components/portal-manager/portal-manager').then(
                        m => m.PortalManager
                     )
               },
               {
                  path: 'categories',
                  canActivate: [
                     controlPortalGuard,
                     controlPermissionGuard('pages.write')
                  ],
                  loadComponent: () =>
                     import('./service-category/components/service-category/service-category').then(
                        m => m.ServiceCategoryComponent
                     )
               },
               {
                  path: 'pages',
                  canActivate: [
                     controlPortalGuard,
                     controlPermissionGuard('pages.read')
                  ],
                  loadComponent: () =>
                     import('./page-catalog/components/page-catalog/page-catalog').then(
                        m => m.PageCatalog
                     )
               },
               {
                  path: 'layouts',
                  canActivate: [
                     controlPortalGuard,
                     controlPermissionGuard('pages.write')
                  ],
                  loadComponent: () =>
                     import('./page-layout-builder/components/page-layout-builder/page-layout-builder').then(
                        m => m.PageLayoutBuilder
                     )
               },
               {
                  path: 'layouts/:pageName',
                  canActivate: [
                     controlPortalGuard,
                     controlPermissionGuard('pages.write')
                  ],
                  loadComponent: () =>
                     import('./page-layout-builder/components/page-layout-builder/page-layout-builder').then(
                        m => m.PageLayoutBuilder
                     )
               },
               {
                  path: 'releases/new',
                  canActivate: [controlPermissionGuard('widgets.write')],
                  loadComponent: () =>
                     import('./widget-release-form/components/widget-release-form/widget-release-form').then(
                        m => m.WidgetReleaseForm
                     )
               },
               {
                  path: 'releases',
                  canActivate: [controlPermissionGuard('widgets.write')],
                  loadComponent: () =>
                     import('./widget-release-registry/widget-release-registry').then(
                        m => m.WidgetReleaseRegistry
                     )
               },
               {
                  path: 'docs',
                  canActivate: [controlPermissionGuard('pages.read')],
                  loadComponent: () =>
                     import('./widget-docs/widget-docs').then(m => m.WidgetDocs)
               }
            ]
         }
      ]
   },
   {
      path: '**',
      redirectTo: 'login'
   }
];
