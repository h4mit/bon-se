import {
   type ActionBarAction,
   type ActionBarBadge,
   type PortalActionBar,
   type PortalLayoutItem,
   type PortalLayoutSchema
} from '@metabase-workspace/control/contracts';
import type {
   LayoutActionBarActionDto,
   LayoutActionBarBadgeDto,
   LayoutActionBarDto,
   LayoutDto,
   LayoutItemDto
} from '../dto/page.dto';

export function toPortalLayoutSchema(dto: LayoutDto): PortalLayoutSchema {
   return {
      layout: dto.layout,
      ...(dto.backgroundImage === undefined
         ? {}
         : { backgroundImage: dto.backgroundImage }),
      ...(dto.backgroundColor === undefined
         ? {}
         : { backgroundColor: dto.backgroundColor }),
      ...(dto.fullBleed === undefined ? {} : { fullBleed: dto.fullBleed }),
      ...(dto.padding === undefined ? {} : { padding: dto.padding }),
      // The action bar is optional: null (the builder's "no action bar") and
      // undefined both save a page without one.
      ...(dto.actionBar === undefined || dto.actionBar === null
         ? {}
         : { actionBar: toPortalActionBar(dto.actionBar) }),
      sections: dto.sections.map(section => ({
         type: section.type,
         sectionId: section.sectionId,
         ...(section.direction === undefined
            ? {}
            : { direction: section.direction }),
         ...(section.titleKey === undefined
            ? {}
            : { titleKey: section.titleKey }),
         ...(section.eyebrowKey === undefined
            ? {}
            : { eyebrowKey: section.eyebrowKey }),
         ...(section.descriptionKey === undefined
            ? {}
            : { descriptionKey: section.descriptionKey }),
         ...(section.metricKey === undefined
            ? {}
            : { metricKey: section.metricKey }),
         ...(section.items === undefined
            ? {}
            : { items: section.items.map(toPortalLayoutItem) })
      }))
   };
}

function toPortalActionBar(dto: LayoutActionBarDto): PortalActionBar {
   const { left, right, ...rest } = dto;
   return {
      ...rest,
      ...(left === undefined ? {} : { left: toActionBarAction(left) }),
      ...(right === undefined ? {} : { right: toActionBarAction(right) })
   };
}

function toActionBarAction(dto: LayoutActionBarActionDto): ActionBarAction {
   const { badge, ...rest } = dto;
   return badge === undefined ? rest : { ...rest, badge: toBadge(badge) };
}

/** The DTO validated the fields its source requires. */
function toBadge(dto: LayoutActionBarBadgeDto): ActionBarBadge {
   return dto.source === 'intent'
      ? { source: 'intent', key: dto.key ?? '', style: dto.style }
      : {
           source: 'service',
           serviceKey: dto.serviceKey ?? '',
           path: dto.path ?? '',
           field: dto.field ?? '',
           style: dto.style,
           ...(dto.refreshSeconds === undefined
              ? {}
              : { refreshSeconds: dto.refreshSeconds })
        };
}

function toPortalLayoutItem(item: LayoutItemDto): PortalLayoutItem {
   const kycVisibility =
      item.kycVisibility ??
      (item.allowWithoutKyc === undefined
         ? undefined
         : item.allowWithoutKyc
           ? 'all'
           : 'verified');
   const kycAccess = kycVisibility === undefined ? {} : { kycVisibility };
   switch (item.type) {
      case 'slot':
         return {
            type: 'slot',
            slotId: requiredItemField(item.slotId, 'slotId'),
            ...(item.widgetId === undefined ? {} : { widgetId: item.widgetId }),
            ...(item.requiredPermissions?.length
               ? { requiredPermissions: [...new Set(item.requiredPermissions)] }
               : {}),
            ...kycAccess
         };
      case 'service':
         return {
            type: 'service',
            serviceKey: requiredItemField(item.serviceKey, 'serviceKey'),
            ...kycAccess
         };
      case 'category':
         return {
            type: 'category',
            categoryKey: requiredItemField(item.categoryKey, 'categoryKey'),
            ...kycAccess
         };
   }
}

function requiredItemField(
   value: string | undefined,
   field: 'slotId' | 'serviceKey' | 'categoryKey'
): string {
   if (value === undefined || value.length === 0) {
      throw new TypeError(`Validated layout item is missing ${field}`);
   }
   return value;
}
