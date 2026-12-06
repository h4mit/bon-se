export interface ServiceIntentContext {
   correlationId?: string;
   sourceServiceId?: string;
   totalSteps?: number;
   currentStep?: number;
}

export interface ServiceIntent<TPayload = unknown> {
   action: string;
   payload: TPayload;
   context?: ServiceIntentContext;
}

export interface IntentHandler<TPayload = unknown, TResult = unknown> {
   action: string;
   description?: string;
   handle: (
      payload: TPayload,
      context: ServiceIntentContext
   ) => TResult | Promise<TResult>;
}
