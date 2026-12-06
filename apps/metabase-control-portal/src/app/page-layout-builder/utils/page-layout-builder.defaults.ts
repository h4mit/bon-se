import {
   PageLayout,
   PageSection,
   PageSlot
} from '../types/page-layout-builder.types';

export function blankLayout(): PageLayout {
   return { layout: 'portal-page-v1', sections: [] };
}

export function section(sectionId: string): PageSection {
   return {
      type: 'widgets',
      sectionId,
      direction: 'vertical',
      items: [{ type: 'slot', slotId: 'slot-1' }]
   };
}

export function normalizeLayout(value: PageLayout): PageLayout {
   const sections = value.sections ?? [];
   return {
      ...value,
      sections: sections.map(current => ({
         ...current,
         direction:
            current.direction ??
            ((current.items?.length ?? 0) > 1 ? 'horizontal' : 'vertical')
      }))
   };
}

export function nextSectionId(count: number): string {
   return `section-${count + 1}`;
}

export function nextSlotId(count: number): string {
   return `slot-${count + 1}`;
}

export function nextAvailableSlotId(current: PageSection): string {
   const used = new Set(
      (current.items ?? [])
         .filter((item): item is PageSlot => item.type === 'slot')
         .map(item => item.slotId)
   );
   let index = 1;
   while (used.has(`slot-${index}`)) index += 1;
   return `slot-${index}`;
}

export function nextAvailableSectionId(
   sections: PageSection[],
   base: string
): string {
   const used = new Set(sections.map(item => item.sectionId));
   let index = 2;
   while (used.has(`${base}-${index}`)) index += 1;
   return `${base}-${index}`;
}
