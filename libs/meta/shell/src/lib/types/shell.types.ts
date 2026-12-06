import { type PortalMenuItem } from '@metabase-workspace/control/client';

export interface MenuGroup {
   category: string;
   label: string;
   items: PortalMenuItem[];
}
