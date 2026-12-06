import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input
} from '@angular/core';
import { RuntimeConfigService, TranslatePipe } from '@bon3/core';
import { PortalSessionReferenceService } from '../../portal-auth/services/portal-session-reference.service';

@Component({
   selector: 'lib-dashboard-session-reference',
   imports: [TranslatePipe],
   changeDetection: ChangeDetectionStrategy.OnPush,
   templateUrl: './dashboard-session-reference.html',
   styleUrl: './dashboard-session-reference.scss'
})
export class DashboardSessionReference {
   readonly currentRoute = input.required<string>();
   private readonly runtime = inject(RuntimeConfigService);
   private readonly session = inject(PortalSessionReferenceService);
   protected readonly reference = computed(() =>
      this.currentRoute() === this.runtime.portalRoute('dashboard')
         ? this.session.token()
         : null
   );
}
