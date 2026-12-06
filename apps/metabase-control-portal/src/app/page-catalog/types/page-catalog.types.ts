import type { PortalIconType } from '@metabase-workspace/control/contracts';

export interface PageItem {
   pageName: string;
   path: string;
   category: string;
   icon: string;
   iconType?: PortalIconType;
   order: number;
   labelFa: string;
   labelEn: string;
   showInMenu: boolean;
   status: string;
   version: number;
   widgets: string[];
   visibleRoles?: string[];
   visibleUsers?: string[];
   requiredPermissions?: string[];
}
