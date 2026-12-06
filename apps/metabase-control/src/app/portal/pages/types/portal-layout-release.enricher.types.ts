import type { PortalLayoutSlot } from '@metabase-workspace/control/contracts';
import { type ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';

export type ServiceContract = Awaited<
   ReturnType<ServiceContractRepository['list']>
>[number];

export interface ResolvedWidgetRelease {
   version: string;
   buildUrl: string;
   elementTag: string;
   integrity?: string;
   config?: Record<string, unknown>;
   serviceRoutes?: Record<string, string>;
}

/** A slot with the release fields the browser needs to load its widget. */
export type EnrichedPortalLayoutSlot = PortalLayoutSlot & {
   widgetVersion: string;
   widgetBuildUrl: string;
   widgetElementTag: string;
   widgetIntegrity: string;
   widgetConfig: Record<string, unknown>;
};
