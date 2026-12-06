import type { NavItem } from '../../types/control-shell.types';
import {
   Component,
   computed,
   inject,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
   Router,
   RouterLink,
   RouterLinkActive,
   RouterOutlet
} from '@angular/router';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';
import { ControlAuthService } from '../../../auth/services/control-auth.service';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import { AdminControlService } from '@metabase-workspace/control/client';
import { ToastComponent } from '@metabase-workspace/meta/ui';

@Component({
   selector: 'mcp-control-shell',
   imports: [
      RouterLink,
      RouterLinkActive,
      RouterOutlet,
      FormsModule,
      ToastComponent
   ],
   templateUrl: './control-shell.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './control-shell.scss'
})
export class ControlShell {
   readonly auth = inject(ControlAuthService);
   private readonly admin = inject(AdminControlService);
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   readonly portals = this.portalSelection.portals;
   readonly activePortals = computed(() =>
      this.portals().filter(p => p.status === 'active')
   );
   readonly selectedPortalName = this.portalSelection.selectedPortalName;
   readonly hasPortal = computed(() => !!this.selectedPortalName());
   readonly portalLoading = signal(false);
   readonly logoutBusy = signal(false);
   readonly toastMessage = signal('');
   private toastTimer: ReturnType<typeof setTimeout> | null = null;
   readonly profile = this.auth.profile;
   readonly selectedPortal = computed(() =>
      this.portalSelection.selectedPortal()
   );
   readonly activePortalLabel = computed(() => {
      const portal = this.selectedPortal();
      return (
         portal?.branding?.displayName ||
         portal?.displayName ||
         portal?.portalName ||
         this.text('control.portals.select_placeholder')
      );
   });
   readonly navItems: NavItem[] = [
      {
         route: '/dashboard',
         key: 'control.nav.overview',
         hintKey: 'control.nav.overview_hint',
         icon: '⌁',
         permission: 'pages.read',
         requiresPortal: true
      },
      {
         route: '/users',
         key: 'control.nav.users',
         hintKey: 'control.nav.users_hint',
         icon: '◎',
         permission: 'users.read',
         requiresPortal: false
      },
      {
         route: '/services/registry',
         key: 'control.nav.service_registry',
         hintKey: 'control.nav.service_registry_hint',
         icon: '⌘',
         permission: 'admin.manage',
         requiresPortal: false
      },
      {
         route: '/services/portals',
         key: 'control.nav.portals',
         hintKey: 'control.nav.portals_hint',
         icon: '◈',
         permission: 'admin.manage',
         requiresPortal: false
      },
      {
         route: '/services/categories',
         key: 'control.nav.service_menu',
         hintKey: 'control.nav.service_menu_hint',
         icon: '▦',
         permission: 'pages.write',
         requiresPortal: true
      },
      {
         route: '/services/pages',
         key: 'control.nav.pages',
         hintKey: 'control.nav.pages_hint',
         icon: '☷',
         permission: 'pages.read',
         requiresPortal: true
      },
      {
         route: '/services/layouts',
         key: 'control.nav.layouts',
         hintKey: 'control.nav.layouts_hint',
         icon: '▤',
         permission: 'pages.write',
         requiresPortal: true
      },
      {
         route: '/services/releases',
         key: 'control.nav.widget_releases',
         hintKey: 'control.nav.widget_releases_hint',
         icon: '⇧',
         permission: 'widgets.write',
         requiresPortal: false
      },
      {
         route: '/services/docs',
         key: 'control.nav.widget_docs',
         hintKey: 'control.nav.widget_docs_hint',
         icon: '§',
         permission: 'pages.read',
         requiresPortal: false
      }
   ];
   readonly visibleNavItems = computed(() =>
      this.navItems.filter(item => this.auth.hasPermission(item.permission))
   );

   constructor() {
      void this.loadPortals();
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   selectPortal(portalName: string): void {
      this.portalSelection.select(portalName);
      const url = this.router.url;
      if (
         url.startsWith('/services/portals/') &&
         url !== '/services/portals/new'
      ) {
         void this.router.navigate(['/services/portals', portalName]);
      }
   }

   selectedPortalRoute(): string {
      const portalName = this.selectedPortalName();
      return portalName
         ? `/services/portals/${encodeURIComponent(portalName)}`
         : '/services/portals';
   }

   async logout(): Promise<void> {
      this.logoutBusy.set(true);
      try {
         await this.auth.logout();
      } finally {
         this.logoutBusy.set(false);
      }
   }

   displayName(): string {
      return this.profile()?.phone || this.text('control.user.unknown');
   }

   initials(): string {
      return this.displayName().trim().slice(0, 2).toUpperCase();
   }

   roleLabelKey(): string {
      const role = this.profile()?.roles?.[0];
      return role ? `admin.login.role.${role}` : 'control.user.role_unknown';
   }

   permissionCount(): number {
      return this.profile()?.permissions?.length || 0;
   }

   private async loadPortals(): Promise<void> {
      this.portalLoading.set(true);
      try {
         const portals = await firstValueFrom(this.admin.listPortals());
         this.portalSelection.setPortals(portals);
      } catch {
         this.portalSelection.setPortals([]);
      } finally {
         this.portalLoading.set(false);
      }
   }
}
