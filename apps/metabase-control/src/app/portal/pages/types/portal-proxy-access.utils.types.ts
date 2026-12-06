import type {
   PortalLayoutSlot,
   PortalPageMeta
} from '@metabase-workspace/control/contracts';

export type ProxyAccessPage = PortalPageMeta & { publishedSchema: unknown };

/** A page (and for widgets, the slot) that lets a viewer call a service. */
export interface ProxyAssignment {
   page: ProxyAccessPage;
   slot?: PortalLayoutSlot;
}
