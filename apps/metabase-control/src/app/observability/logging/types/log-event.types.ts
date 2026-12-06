export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEvent {
   type: 'http' | 'service_error' | 'console';
   level: LogLevel;
   at: string;
   message: string;
   portal?: string;
   lang?: string;
   path?: string;
   method?: string;
   status?: number;
   user?: string;
   payload?: Record<string, unknown>;
}

export interface QueuedLog {
   level: LogLevel;
   record: Record<string, unknown>;
}
