import type {
   ApplicationErrorCategory,
   ApplicationErrorOptions,
   ApplicationErrorDiagnostics
} from './types/application-error.types';

/**
 * Framework-independent expected failure.
 * HTTP mapping belongs to the global transport filter.
 */
export class ApplicationError extends Error {
   readonly name = 'ApplicationError';

   constructor(
      readonly code: string,
      readonly category: ApplicationErrorCategory,
      options: ApplicationErrorOptions = {}
   ) {
      super(code);
      this.details = options.details;
      this.cause = options.cause;
      this.diagnostics = options.diagnostics;
   }

   readonly details?: unknown;
   readonly cause?: unknown;
   readonly diagnostics?: ApplicationErrorDiagnostics;
}
