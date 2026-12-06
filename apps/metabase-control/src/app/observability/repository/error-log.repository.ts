import type { ErrorLogEntity } from '../schema/index';

/** Operational error records surfaced to administrators. */
export abstract class ErrorLogRepository {
   abstract log(code: string, message: string): Promise<void>;

   /** The most recent errors, newest first. */
   abstract recent(): Promise<ErrorLogEntity[]>;
}
