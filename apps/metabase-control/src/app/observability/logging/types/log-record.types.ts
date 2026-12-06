export interface LogRecordInput {
   timestamp: string;
   level: string;
   message: unknown;
   logger?: string;
   dataset?: string;
   stack?: string;
}
