import type { PortalIconType } from '@metabase-workspace/control/contracts';

export interface ApiEnvelope<T> {
   data: T;
}

export interface VisibleServiceItem {
   key: string;
   route: string;
   serviceKey?: string;
   widgetId: string;
   widgetElementTag?: string;
   widgetVersion?: string;
   widgetBuildUrl?: string;
   widgetIntegrity?: string;
   rolloutMode?: 'stable' | 'blue-green' | 'canary';
   rolloutChannel?: 'stable' | 'blue' | 'green' | 'canary';
   icon: string;
   iconType?: PortalIconType;
   methods: string[];
   queryParams: string[];
   label: string;
   order: number;
   isDisabled?: boolean;
   isComingSoon?: boolean;
   channel?: string;
}

export interface VisibleServiceCategory {
   key: string;
   icon: string;
   label: string;
   order: number;
   services: VisibleServiceItem[];
}

/** The BFF sends both labels; the client picks one for the locale. */
export interface LocalizedLabels {
   key: string;
   labelFa?: string;
   labelEn?: string;
}

export type ServiceItemResponse = Omit<VisibleServiceItem, 'label'> &
   LocalizedLabels;

export type ServiceCategoryResponse = Omit<
   VisibleServiceCategory,
   'label' | 'services'
> &
   LocalizedLabels & { services: ServiceItemResponse[] };
