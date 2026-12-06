import { type PortalMenuItem } from '@bon3/control-client';

export interface MenuGroup {
   category: string;
   label: string;
   items: PortalMenuItem[];
}

export interface MobileNavIcon {
   image?: string;
   animation?: string;
   text?: string;
}
