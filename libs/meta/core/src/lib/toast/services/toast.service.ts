import type { ToastVariant, Toast } from '../types/toast.service.types';
import { Injectable, signal } from '@angular/core';
import { browserId } from '../../browser/utils/browser-id';

@Injectable({ providedIn: 'root' })
export class ToastService {
   private readonly _toasts = signal<Toast[]>([]);

   readonly toasts = this._toasts.asReadonly();

   success(message: string, duration = 4000): void {
      this.push('success', message, duration);
   }

   error(message: string, duration = 6000): void {
      this.push('error', message, duration);
   }

   warning(message: string, duration = 5000): void {
      this.push('warning', message, duration);
   }

   info(message: string, duration = 4000): void {
      this.push('info', message, duration);
   }

   dismiss(id: string): void {
      this._toasts.update(list => list.filter(t => t.id !== id));
   }

   private push(
      variant: ToastVariant,
      message: string,
      duration: number
   ): void {
      if (
         !this._toasts().some(
            toast => toast.variant === variant && toast.message === message
         )
      ) {
         const id = browserId();
         this._toasts.update(list => [...list, { id, variant, message }]);
         setTimeout(() => this.dismiss(id), duration);
      }
   }
}
