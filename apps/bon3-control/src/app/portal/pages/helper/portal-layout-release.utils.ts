import type {
   PortalLayoutSchema,
   PortalLayoutSlot
} from '@bon3/control-contracts';

export function widgetSlots(schema: PortalLayoutSchema): PortalLayoutSlot[] {
   return schema.sections
      .flatMap(section => section.items ?? [])
      .filter((item): item is PortalLayoutSlot => item.type === 'slot');
}
