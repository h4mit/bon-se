import { ControlProfile } from '../control-profile/control-profile';
import { ShellIcon } from '../shell-icon/shell-icon';
import { controlNavigation } from '../../control-navigation';
import {
   Component,
   computed,
   inject,
   LOCALE_ID,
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
import { LocalizationService } from '@bon3/core';
import { firstValueFrom } from 'rxjs';
import { ControlAuthService } from '../../../auth/services/control-auth.service';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import { AdminControlService } from '@bon3/control-client';
import { ToastComponent } from '@bon3/ui';

@Component({
   selector: 'mcp-control-shell',
   imports: [
      RouterLink,
      RouterLinkActive,
      RouterOutlet,
      FormsModule,
      ControlProfile,
      ShellIcon,
      ToastComponent
   ],
   templateUrl: './control-shell.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrls: [
      './control-shell.scss',
      './shell-context.scss',
      './shell-primary.scss'
   ]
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
   readonly portalLoadFailed = signal(false);
   readonly wordmark = inject(LOCALE_ID).startsWith('en')
      ? '/logos/Bon3-Latin.svg'
      : '/logos/Bon3-Persian.svg';
   readonly navItems = controlNavigation;
   readonly visibleNavItems = computed(() =>
      this.navItems.filter(item => this.auth.hasPermission(item.permission))
   );

   readonly primaryNavItems = computed(() => {
      const available = this.visibleNavItems().filter(
         item => !item.requiresPortal || this.hasPortal()
      );
      return ['/dashboard', '/services/portals', '/users'].flatMap(route =>
         available.filter(item => item.route === route)
      );
   });
   readonly navigationGroups = computed(() => {
      const items = this.visibleNavItems();
      return [
         items.filter(item => item.requiresPortal),
         items.filter(item => !item.requiresPortal)
      ].filter(group => group.length);
   });
   readonly homeRoute = computed(
      () =>
         this.visibleNavItems().find(
            item => !item.requiresPortal || this.hasPortal()
         )?.route ?? null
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

   private async loadPortals(): Promise<void> {
      const initialCatalog = this.portals();
      this.portalLoading.set(true);
      try {
         const portals = await firstValueFrom(this.admin.listPortals());
         if (this.portals() === initialCatalog) {
            this.portalSelection.setPortals(portals);
            if (
               this.hasPortal() &&
               !this.activePortals().some(
                  portal => portal.portalName === this.selectedPortalName()
               )
            ) {
               this.portalSelection.select('');
            }
         }
      } catch {
         if (this.portals() === initialCatalog) {
            this.portalLoadFailed.set(true);
            this.portalSelection.setPortals([]);
         }
      } finally {
         this.portalLoading.set(false);
      }
   }
}
