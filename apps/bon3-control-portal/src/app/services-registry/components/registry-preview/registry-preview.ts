import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   linkedSignal,
   signal
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { JsonPipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { AdminServicesService } from '@bon3/control-client';
import type {
   AdminService,
   AdminServicePreview
} from '@bon3/control-contracts';
import {
   LocalizationService,
   resolveApiErrorMessage,
   RuntimeConfigService
} from '@bon3/core';
import { previewSummary } from './preview-summary';

@Component({
   selector: 'mcp-registry-preview',
   imports: [JsonPipe],
   templateUrl: './registry-preview.html',
   styleUrl: './registry-preview.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegistryPreview {
   private readonly api = inject(AdminServicesService);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly untilDestroyed = takeUntilDestroyed<AdminServicePreview>();
   private request?: Subscription;
   readonly i18n = inject(LocalizationService);
   readonly services = input.required<AdminService[]>();
   readonly options = computed(() =>
      this.services().filter(service => service.previewPath)
   );
   readonly key = linkedSignal<AdminService[], string>({
      source: this.options,
      computation: (options, previous) => {
         if (
            previous &&
            options.some(service => service.key === previous.value)
         )
            return previous.value;
         return (
            (options.find(service => service.status === 'active') ?? options[0])
               ?.key ?? ''
         );
      }
   });
   readonly selected = computed(() =>
      this.options().find(service => service.key === this.key())
   );
   readonly locale = computed(() => this.runtime.config().locale);
   private readonly outcome = signal<{
      key: string;
      reply?: AdminServicePreview;
      error?: string;
      pending?: boolean;
   } | null>(null);
   readonly state = computed(() =>
      this.selected()?.status === 'active' && this.outcome()?.key === this.key()
         ? this.outcome()
         : null
   );
   readonly summary = computed(() =>
      previewSummary(this.state()?.reply?.data, this.locale(), key =>
         this.i18n.t(key)
      )
   );

   select(key: string): void {
      this.request?.unsubscribe();
      this.outcome.set(null);
      this.key.set(key);
   }

   run(): void {
      const service = this.selected();
      if (service?.status === 'active' && !this.state()?.pending) {
         const key = service.key;
         this.request?.unsubscribe();
         this.outcome.set({ key, pending: true });
         this.request = this.api
            .preview(key)
            .pipe(this.untilDestroyed)
            .subscribe({
               next: reply => this.outcome.set({ key, reply }),
               error: error => {
                  const reason =
                     error instanceof HttpErrorResponse
                        ? resolveApiErrorMessage(error.error, this.locale())
                        : null;
                  this.outcome.set({
                     key,
                     error:
                        reason ??
                        this.i18n.t('control.services.preview.unavailable')
                  });
               }
            });
      }
   }

   label(service: AdminService): string {
      const label = this.locale() === 'en' ? service.labelEn : service.labelFa;
      return label || service.key;
   }
}
