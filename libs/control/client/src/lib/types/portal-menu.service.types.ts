import type { PortalIconType } from '@metabase-workspace/control/contracts';

export interface ApiEnvelope<T> {
   data: T;
}

export interface PortalMenuItem {
   key: string;
   category: string;
   route: string;
   widgetId: string;
   icon: string;
   iconType?: PortalIconType;
   methods: string[];
   queryParams: string[];
   widgetVersion: string;
   rolloutMode?: 'stable' | 'blue-green' | 'canary';
   rolloutChannel?: 'stable' | 'blue' | 'green' | 'canary';
   widgetBuildUrl?: string;
   widgetIntegrity?: string;
   widgetElementTag?: string;
   channel?: string;
   label: string;
   order: number;
}
