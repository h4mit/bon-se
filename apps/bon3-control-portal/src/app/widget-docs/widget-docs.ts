import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { ShellIcon } from '../control-shell/components/shell-icon/shell-icon';
import { ApiReference } from './api-reference';
import { WidgetExamples } from './widget-examples';

@Component({
   selector: 'mcp-widget-docs',
   imports: [ApiReference, RouterLink, ShellIcon, WidgetExamples],
   templateUrl: './widget-docs.html',
   styleUrl: './widget-docs.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class WidgetDocs {
   protected readonly i18n = inject(LocalizationService);
   private readonly auth = inject(ControlAuthService);
   private readonly route = inject(ActivatedRoute);
   private readonly fragment = toSignal(this.route.fragment, {
      initialValue: this.route.snapshot.fragment
   });
   protected readonly reference = computed(() => {
      const hash = this.fragment();
      return !!hash && hash !== 'guide';
   });
   protected readonly canPublish = computed(() =>
      this.auth.hasPermission('widgets.write')
   );
   protected readonly canSeeRegistry = computed(() =>
      this.auth.hasPermission('admin.manage')
   );
}
