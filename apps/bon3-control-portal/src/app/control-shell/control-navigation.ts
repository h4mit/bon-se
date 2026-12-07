import type { NavItem } from './types/control-shell.types';

export const controlNavigation: NavItem[] = [
   {
      route: '/dashboard',
      key: 'control.nav.overview',
      hintKey: 'control.nav.overview_hint',
      icon: 'overview',
      permission: 'pages.read',
      requiresPortal: true
   },
   {
      route: '/users',
      key: 'control.nav.users',
      hintKey: 'control.nav.users_hint',
      icon: 'users',
      permission: 'users.read',
      requiresPortal: false
   },
   {
      route: '/audit',
      key: 'control.audit.title',
      hintKey: 'control.audit.nav_hint',
      icon: 'audit',
      permission: 'admin.manage',
      requiresPortal: false
   },
   {
      route: '/services/registry',
      key: 'control.nav.service_registry',
      hintKey: 'control.nav.service_registry_hint',
      icon: 'registry',
      permission: 'admin.manage',
      requiresPortal: false
   },
   {
      route: '/services/portals',
      key: 'control.nav.portals',
      hintKey: 'control.nav.portals_hint',
      icon: 'portals',
      permission: 'admin.manage',
      requiresPortal: false
   },
   {
      route: '/services/categories',
      key: 'control.nav.service_menu',
      hintKey: 'control.nav.service_menu_hint',
      icon: 'services',
      permission: 'pages.write',
      requiresPortal: true
   },
   {
      route: '/services/pages',
      key: 'control.nav.pages',
      hintKey: 'control.nav.pages_hint',
      icon: 'pages',
      permission: 'pages.read',
      requiresPortal: true
   },
   {
      route: '/services/layouts',
      key: 'control.nav.layouts',
      hintKey: 'control.nav.layouts_hint',
      icon: 'layouts',
      permission: 'pages.write',
      requiresPortal: true
   },
   {
      route: '/services/releases',
      key: 'control.nav.widget_releases',
      hintKey: 'control.nav.widget_releases_hint',
      icon: 'releases',
      permission: 'widgets.write',
      requiresPortal: false
   },
   {
      route: '/services/docs',
      key: 'control.nav.widget_docs',
      hintKey: 'control.nav.widget_docs_hint',
      icon: 'docs',
      permission: 'pages.read',
      requiresPortal: false
   }
];
