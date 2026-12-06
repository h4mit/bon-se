import type { PortalIconType } from './portal-icon.types';

export type ServiceRolloutMode = 'stable' | 'blue-green' | 'canary';

export interface ServiceMenuItem {
   portalName: string;
   key: string;
   category: string;
   route: string;
   serviceKey: string;
   widgetId: string;
   icon: string;
   iconType?: PortalIconType;
   labelFa: string;
   labelEn: string;
   rolloutMode: ServiceRolloutMode;
   widgetVersion: string;
   widgetBuildUrl: string;
   widgetElementTag: string;
   methods: string[];
   queryParams: string[];
   visibleRoles: string[];
   visibleUsers: string[];
   requiredPermissions: string[];
   channels: string[];
   isActive: boolean;
   isDisabled?: boolean;
   isComingSoon?: boolean;
   order: number;
}
