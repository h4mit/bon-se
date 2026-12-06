import { Injectable, signal } from '@angular/core';

/** Backs the alert the widget renders for its own failed requests (see widget-api-error.interceptor.ts). */
@Injectable({ providedIn: 'root' })
export class WidgetErrorFeedbackService {
   readonly message = signal<string | null>(null);
   private timer?: ReturnType<typeof setTimeout>;

   show(text: string): void {
      clearTimeout(this.timer);
      this.message.set(text);
      this.timer = setTimeout(() => {
         this.hide();
      }, 6000);
   }

   hide(): void {
      clearTimeout(this.timer);
      this.message.set(null);
   }
}
