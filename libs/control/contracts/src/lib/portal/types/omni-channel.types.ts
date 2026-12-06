export type OmniChannel =
   'web' | 'pwa' | 'android' | 'ios' | 'kiosk' | 'agent' | 'widget';

export interface ChannelPolicy {
   channel: OmniChannel;
   enabled: boolean;
   allowedOrigins: string[];
}
