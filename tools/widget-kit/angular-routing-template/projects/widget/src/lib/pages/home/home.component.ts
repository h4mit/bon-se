import {
   ChangeDetectionStrategy,
   Component,
   DestroyRef,
   ElementRef,
   type OnInit,
   computed,
   inject,
   signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TeyfButton } from '@teyf/angular/button';
import { WidgetComponent } from '../../widget.component';
import type { WidgetNavigateEvent } from '../../widget-contract';

@Component({
   standalone: true,
   changeDetection: ChangeDetectionStrategy.OnPush,
   imports: [RouterLink, TeyfButton],
   selector: 'b3w-home',
   template: `
      <header>
         <span>{{ kindLabel }}</span>
         <h2>{{ title() }}</h2>
      </header>

      <p>{{ content }}</p>

      @if (receivedIntents().length > 0) {
         <div class="intent-received">
            <strong>📥 {{ receivedLabel }}:</strong>
            <ul>
               @for (item of receivedIntents(); track $index) {
                  <li>{{ item }}</li>
               }
            </ul>
         </div>
      }

      <nav class="actions">
         <teyf-button variant="primary" routerLink="/detail">
            {{ detailLabel }}
         </teyf-button>
         <teyf-button
            variant="default"
            outline
            (click)="navigateOut('/dashboard')"
         >
            {{ dashboardLabel }}
         </teyf-button>
      </nav>
   `,
   styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
   private readonly rootWidget = inject(WidgetComponent, { optional: true });
   private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
   private readonly destroyRef = inject(DestroyRef);

   readonly widgetConfig = computed(
      () => this.rootWidget?.widgetConfig() ?? null
   );
   readonly widgetContext = computed(
      () => this.rootWidget?.widgetContext() ?? null
   );

   readonly kindLabel = 'Angular Widget';
   readonly detailLabel = $localize`:@@widget.home.detail:مشاهده جزئیات`;
   readonly dashboardLabel = $localize`:@@widget.home.dashboard:بازگشت به داشبورد`;
   readonly receivedLabel = $localize`:@@widget.home.receivedIntents:Intent های دریافتی`;

   readonly title = computed(() => {
      const config = this.widgetConfig();
      return typeof config?.title === 'string'
         ? config.title
         : $localize`:@@widget.app.title:عنوان ویجت Angular`;
   });
   readonly content = $localize`:@@widget.app.content:محتوای ویجت Angular خود را اینجا بنویسید`;

   readonly receivedIntents = signal<string[]>([]);

   ngOnInit(): void {
      const hostApi = this.rootWidget?.widgetHost();
      if (!hostApi) return;

      // Subscribe to incoming intents from other widgets or the portal
      const unsubscribe = hostApi.subscribe(
         'widget.message',
         (payload: unknown) => {
            const message =
               typeof payload === 'object' && payload !== null
                  ? (payload as { message?: unknown }).message
                  : undefined;
            const msg =
               typeof message === 'string' ? message : JSON.stringify(payload);
            this.receivedIntents.update(list => [...list, msg]);
         }
      );

      this.destroyRef.onDestroy(unsubscribe);
   }

   navigateOut(route: string): void {
      this.host.nativeElement.dispatchEvent(
         new CustomEvent('widget-event', {
            bubbles: true,
            composed: true,
            detail: { type: 'navigate', route } satisfies WidgetNavigateEvent
         })
      );
   }
}
