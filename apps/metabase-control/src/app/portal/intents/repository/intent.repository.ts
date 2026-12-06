import type { IntentEntity } from '../../schema/index';

/** Intents published by a portal for other widgets to react to. */
export abstract class IntentRepository {
   abstract publish(
      action: string,
      source: string,
      payload: Record<string, unknown>
   ): Promise<void>;

   /** Intents published by `source`, newest first. */
   abstract listBySource(source: string): Promise<IntentEntity[]>;
}
