import {
   isPortalItemVisibleForKyc,
   type KycLevel,
   type PortalLayoutSchema,
   type PortalLayoutSlot,
   type PortalPageMeta,
   type ViewerClaims
} from '@metabase-workspace/control/contracts';
import { canViewAudience } from '../../common/policy/audience.policy';

/** Audience rules: listed users, roles and permissions must all match. */
export function canViewPage(
   page: PortalPageMeta,
   claims: ViewerClaims | null
): boolean {
   return canViewAudience(page, claims);
}

export function canViewPageForKyc(
   page: PortalPageMeta,
   kycEnabled: boolean,
   kycLevel: KycLevel | null
): boolean {
   return !kycEnabled || isPortalItemVisibleForKyc(page, kycLevel);
}

/** Drops hero and items the viewer's KYC level may not see. */
export function kycVisibleSchema(
   schema: PortalLayoutSchema,
   kycLevel: KycLevel | null
): PortalLayoutSchema {
   return {
      ...schema,
      sections: schema.sections
         .filter(section => kycLevel === 'verified' || section.type !== 'hero')
         .map(section => ({
            ...section,
            ...(section.items === undefined
               ? {}
               : {
                    items: section.items.filter(item =>
                       isPortalItemVisibleForKyc(item, kycLevel)
                    )
                 })
         }))
         .filter(
            section => section.items === undefined || section.items.length > 0
         )
   };
}

/** A slot's widget permissions must all be held (no list: everyone). */
export function canViewSlot(
   slot: Pick<PortalLayoutSlot, 'requiredPermissions'>,
   claims: ViewerClaims | null
): boolean {
   return canViewAudience(
      { requiredPermissions: slot.requiredPermissions },
      claims
   );
}

/**
 * Replaces each slot the viewer may not see with a forbidden marker (no
 * widget, so no release is resolved) and drops every slot's permission list.
 */
export function permissionVisibleSchema(
   schema: PortalLayoutSchema,
   claims: ViewerClaims | null
): PortalLayoutSchema {
   return {
      ...schema,
      sections: schema.sections.map(section =>
         section.items === undefined
            ? section
            : {
                 ...section,
                 items: section.items.map(item => {
                    if (item.type !== 'slot') return item;
                    const { requiredPermissions, ...slot } = item;
                    return canViewSlot({ requiredPermissions }, claims)
                       ? slot
                       : {
                            type: 'slot' as const,
                            slotId: slot.slotId,
                            access: 'forbidden' as const
                         };
                 })
              }
      )
   };
}
