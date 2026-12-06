import type {
   ServiceContract,
   ResolvedWidgetRelease,
   EnrichedPortalLayoutSlot
} from '../types/portal-layout-release.enricher.types';
import { Injectable } from '@nestjs/common';
import type {
   PortalLayoutSchema,
   PortalLayoutSlot
} from '@metabase-workspace/control/contracts';
import { ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';
import { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import { preferredRelease } from '../../../widgets/policy/widget-release.policy';
import { widgetSlots } from '../helper/portal-layout-release.utils';

/**
 * Decorates a page schema's widget slots with the stable release a browser
 * must load (bundle URL, SRI, element tag) and the backend routes each widget
 * is authorized to call.
 */
@Injectable()
export class PortalLayoutReleaseEnricher {
   constructor(
      private readonly releases: WidgetReleaseRepository,
      private readonly contracts: ServiceContractRepository
   ) {}

   async enrich(
      schema: PortalLayoutSchema,
      locale: 'fa' | 'en'
   ): Promise<PortalLayoutSchema> {
      const widgetIds = [
         ...new Set(
            widgetSlots(schema)
               .map(slot => slot.widgetId ?? '')
               .filter(Boolean)
         )
      ];
      const contracts = await this.contracts.list();
      const releaseMap = new Map<string, ResolvedWidgetRelease>();
      for (const widgetId of widgetIds) {
         const release = await this.resolve(widgetId, locale, contracts);
         if (release) releaseMap.set(widgetId, release);
      }

      return {
         ...schema,
         sections: schema.sections.map(section => ({
            ...section,
            items: (section.items ?? []).map(slot => {
               if (slot.type !== 'slot') return slot;
               const release = slot.widgetId
                  ? releaseMap.get(slot.widgetId)
                  : undefined;
               return release ? this.applyRelease(slot, release) : slot;
            })
         }))
      };
   }

   private async resolve(
      widgetId: string,
      locale: 'fa' | 'en',
      contracts: ServiceContract[]
   ): Promise<ResolvedWidgetRelease | null> {
      const release = preferredRelease(await this.releases.list(widgetId));
      if (!release) return null;
      const localized = locale === 'fa' && !!release.buildUrlFa;
      const buildUrl = localized ? release.buildUrlFa : release.buildUrl;
      const integrity = localized ? release.integrityFa : release.integrity;

      const serviceRoutes = { ...(release.serviceRoutes ?? {}) };
      for (const serviceKey of new Set(release.serviceKeys ?? [])) {
         const contract = contracts.find(
            candidate => candidate.serviceKey === serviceKey
         );
         const isAuthorized =
            contract?.ownerWidgetIds.includes(widgetId) &&
            contract.status === 'active';
         serviceRoutes[serviceKey] =
            isAuthorized && contract
               ? `/${encodeURIComponent(contract.microserviceKey)}`
               : '/api/unauthorized';
      }

      return {
         version: release.version,
         buildUrl: buildUrl.replace('{locale}', locale),
         elementTag: release.elementTag,
         integrity,
         config: release.config,
         serviceRoutes: Object.keys(serviceRoutes).length
            ? serviceRoutes
            : undefined
      };
   }

   private applyRelease(
      slot: PortalLayoutSlot,
      release: ResolvedWidgetRelease
   ): EnrichedPortalLayoutSlot {
      return {
         ...slot,
         widgetVersion: release.version,
         widgetBuildUrl: release.buildUrl,
         widgetElementTag: release.elementTag,
         widgetIntegrity: release.integrity ?? '',
         widgetConfig: {
            ...(release.config ?? {}),
            ...(release.serviceRoutes
               ? { serviceRoutes: release.serviceRoutes }
               : {})
         }
      };
   }
}
