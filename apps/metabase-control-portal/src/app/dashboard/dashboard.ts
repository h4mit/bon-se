import {
   Component,
   computed,
   inject,
   ChangeDetectionStrategy
} from '@angular/core';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';

@Component({
   selector: 'mcp-dashboard',
   templateUrl: './dashboard.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './dashboard.widgets.scss'
})
export class Dashboard {
   private readonly i18n = inject(LocalizationService);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   readonly hasPortal = computed(
      () => !!this.portalSelection.selectedPortalName()
   );
   readonly metricCards = [
      {
         titleKey: 'control.dashboard.metric_uptime',
         value: '99.98%',
         tone: 'mint'
      },
      {
         titleKey: 'control.dashboard.metric_sessions',
         value: '12.4k',
         tone: 'navy'
      },
      {
         titleKey: 'control.dashboard.metric_latency',
         value: '84ms',
         tone: 'sky'
      }
   ];

   text(key: string): string {
      return this.i18n.t(key);
   }
}
