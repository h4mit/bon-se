import type {
   PageDraftSnapshot,
   PortalIconType
} from '@bon3/control-contracts';

export interface PageItem extends PageDraftSnapshot {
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
