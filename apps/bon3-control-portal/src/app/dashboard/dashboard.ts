import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { Bon3Icon } from '@bon3/design-system/angular/icon';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { controlNavigation } from '../control-shell/control-navigation';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';
import { DashboardPages } from './dashboard-pages';

const quickRoutes = new Set([
   '/services/layouts',
   '/services/registry',
   '/services/releases',
   '/services/docs'
]);

@Component({
   selector: 'mcp-dashboard',
   imports: [Bon3Icon, RouterLink, DashboardPages],
   templateUrl: './dashboard.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrls: ['./dashboard.layout.scss', './dashboard.widgets.scss']
})
export class Dashboard {
   private readonly i18n = inject(LocalizationService);
   private readonly auth = inject(ControlAuthService);
   private readonly selection = inject(ControlPortalSelectionService);
   readonly portalName = this.selection.selectedPortalName;
   readonly portal = computed(() => this.selection.selectedPortal());
   readonly portalLabel = computed(
      () =>
         this.portal()?.branding?.displayName ||
         this.portal()?.displayName ||
         this.portalName()
   );
   readonly languages = computed(() => {
      const portal = this.portal();
      if (portal?.supportedLanguages?.length) return portal.supportedLanguages;
      return portal?.defaultLang ? [portal.defaultLang] : [];
   });
   readonly canManage = computed(() => this.auth.hasPermission('admin.manage'));
   readonly canEditPages = computed(() =>
      this.auth.hasPermission('pages.write')
   );
   readonly canOpenPages = computed(
      () => !!this.portalName() && this.auth.hasPermission('pages.read')
   );
   readonly tools = computed(() =>
      controlNavigation.filter(
         item =>
            quickRoutes.has(item.route) &&
            (!item.requiresPortal || this.portalName()) &&
            this.auth.hasPermission(item.permission)
      )
   );

   text(key: string): string {
      return this.i18n.t(key);
   }
}
