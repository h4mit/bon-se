import type {
   ServiceIntentContext,
   ServiceIntent,
   IntentHandler
} from '../types/intent-bus.service.types';
import { inject, Injectable, InjectionToken, Provider } from '@angular/core';
import { Subject } from 'rxjs';
import { GlobalLoadingService } from '../../loading/services/global-loading.service';

export const INTENT_HANDLERS = new InjectionToken<IntentHandler[]>(
   'INTENT_HANDLERS'
);

export function provideIntentHandler(handler: IntentHandler): Provider {
   return {
      provide: INTENT_HANDLERS,
      multi: true,
      useValue: handler
   };
}

@Injectable({ providedIn: 'root' })
export class IntentBus {
   private readonly handlers: IntentHandler[] = [
      ...(inject(INTENT_HANDLERS, { optional: true }) ?? [])
   ];
   private readonly loading = inject(GlobalLoadingService);

   public readonly intents$ = new Subject<ServiceIntent<unknown>>();

   async dispatch<TResult = unknown>(
      intent: ServiceIntent<unknown>
   ): Promise<TResult[]> {
      this.intents$.next(intent);

      const matches = this.handlers.filter(
         handler => handler.action === intent.action
      );
      const context: ServiceIntentContext = intent.context ?? {};
      const results = await this.loading.track(
         Promise.all(
            matches.map(handler => handler.handle(intent.payload, context))
         ),
         this.resolveIntentProgress(context)
      );
      return results as TResult[];
   }

   /**
    * Adds a handler from a lazily loaded feature, so the main bundle does not
    * have to import it; the returned function removes it again.
    */
   register(handler: IntentHandler): () => void {
      this.handlers.push(handler);
      return () => {
         const index = this.handlers.indexOf(handler);
         if (index !== -1) this.handlers.splice(index, 1);
      };
   }

   listActions(): string[] {
      return [...new Set(this.handlers.map(handler => handler.action))];
   }

   private resolveIntentProgress(context: ServiceIntentContext): number | null {
      if (
         !context.totalSteps ||
         !context.currentStep ||
         context.totalSteps <= 0
      ) {
         return null;
      }

      return (context.currentStep / context.totalSteps) * 100;
   }
}
