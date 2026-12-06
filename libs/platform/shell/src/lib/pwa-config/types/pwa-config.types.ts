export interface InstallPromptEvent extends Event {
   readonly platforms: string[];
   prompt(): Promise<void>;
   userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaMetric {
   label: string;
   value: string;
   tone: 'good' | 'warn' | 'info';
}

export interface CachePolicy {
   title: string;
   detail: string;
   ttl: string;
}
