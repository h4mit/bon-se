import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { TeyfAlert } from '@teyf/angular/alert';
import {
   ToastService,
   ToastVariant,
   TOAST_CONFIG
} from '@metabase-workspace/meta/core';

const TEYF_VARIANTS: Record<
   ToastVariant,
   'primary' | 'danger' | 'warning' | 'info'
> = {
   success: 'primary',
   error: 'danger',
   warning: 'warning',
   info: 'info'
};

@Component({
   selector: 'lib-toast',
   standalone: true,
   imports: [TeyfAlert],
   templateUrl: './toast.component.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './toast.component.scss'
})
export class ToastComponent {
   readonly svc = inject(ToastService);
   readonly config = inject(TOAST_CONFIG);

   variant(variant: ToastVariant): (typeof TEYF_VARIANTS)[ToastVariant] {
      return TEYF_VARIANTS[variant];
   }
}
