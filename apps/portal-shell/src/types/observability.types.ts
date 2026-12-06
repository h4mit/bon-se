export interface BrowserObservabilityConfig {
   enabled: boolean;
   serviceName: string;
   serviceVersion: string;
   environment: string;
   serverUrl: string;
   transactionSampleRate: number;
   distributedTracingOrigins: string[];
}

export type TelemetryLabels = Record<string, string>;
