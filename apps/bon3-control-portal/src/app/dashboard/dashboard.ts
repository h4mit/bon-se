import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';

const DASHBOARD_TOOLS = [
   {
      route: '/services/layouts',
      title: 'control.nav.layouts',
      description: 'control.nav.layouts_hint',
      permission: 'pages.write',
      requiresPortal: true
   },
   {
      route: '/services/registry',
      title: 'control.nav.service_registry',
      description: 'control.nav.service_registry_hint',
      permission: 'admin.manage',
      requiresPortal: false
   },
   {
      route: '/services/releases',
      title: 'control.nav.widget_releases',
      description: 'control.nav.widget_releases_hint',
      permission: 'widgets.write',
      requiresPortal: false
   },
   {
      route: '/services/docs',
      title: 'control.nav.widget_docs',
      description: 'control.nav.widget_docs_hint',
      permission: 'pages.read',
      requiresPortal: false
   }
] as const;

@Component({
   selector: 'mcp-dashboard',
   imports: [RouterLink],
   templateUrl: './dashboard.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrls: ['./dashboard.layout.scss', './dashboard.widgets.scss']
})
export class Dashboard {
   private readonly i18n = inject(LocalizationService);
   private readonly auth = inject(ControlAuthService);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   readonly portalName = this.portalSelection.selectedPortalName;
   readonly portal = computed(() => this.portalSelection.selectedPortal());
   readonly portalLabel = computed(
      () =>
         this.portal()?.branding?.displayName ||
         this.portal()?.displayName ||
         this.portalName()
   );
   readonly canOpenPages = computed(
      () => !!this.portalName() && this.auth.hasPermission('pages.read')
   );
   readonly tools = computed(() =>
      DASHBOARD_TOOLS.filter(
         tool =>
            (!tool.requiresPortal || this.portalName()) &&
            this.auth.hasPermission(tool.permission)
      )
   );

   text(key: string): string {
      return this.i18n.t(key);
   }
}
