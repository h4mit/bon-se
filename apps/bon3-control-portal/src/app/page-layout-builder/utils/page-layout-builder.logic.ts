import {
   PageItem,
   PageKycVisibility,
   PageLayout,
   PageSection,
   WidgetRelease
} from '../types/page-layout-builder.types';
import { blankLayout, normalizeLayout } from './page-layout-builder.defaults';
import {
   nextAvailableSectionId,
   nextAvailableSlotId,
   section as createSection
} from './page-layout-builder.defaults';

export function addSectionMutation(sections: PageSection[]): PageSection[] {
   const usedIds = new Set(sections.map(s => s.sectionId));
   let count = sections.length;
   let newId = `section-${count + 1}`;
   while (usedIds.has(newId)) {
      count += 1;
      newId = `section-${count + 1}`;
   }
   return [...sections, createSection(newId)];
}

export function removeSectionMutation(
   sections: PageSection[],
   sectionId: string
): PageSection[] {
   return sections.filter(item => item.sectionId !== sectionId);
}

export function setSectionDirectionMutation(
   sections: PageSection[],
   sectionId: string,
   direction: NonNullable<PageSection['direction']>
): PageSection[] {
   return sections.flatMap(current => {
      if (current.sectionId !== sectionId) return [current];
      const slots = current.items ?? [];
      if (direction === 'horizontal' || slots.length <= 1) {
         return [{ ...current, direction }];
      }
      return slots.map((slot, index) => ({
         ...current,
         sectionId:
            index === 0
               ? current.sectionId
               : `${current.sectionId}-${index + 1}`,
         direction: 'vertical' as const,
         items: [slot]
      }));
   });
}

export function appendWidgetMutation(
   sections: PageSection[],
   sectionId: string,
   widgetId: string
): PageSection[] {
   const current = sections.find(section => section.sectionId === sectionId);
   if (!current || current.type !== 'widgets') return sections;

   const emptySlot = current.items?.find(
      item => item.type === 'slot' && !item.widgetId
   );
   if (emptySlot && emptySlot.type === 'slot') {
      return placeWidgetMutation(
         sections,
         sectionId,
         emptySlot.slotId,
         widgetId
      );
   }

   if (current.direction === 'horizontal') {
      return updateSectionMutation(sections, sectionId, section => ({
         ...section,
         items: [
            ...(section.items ?? []),
            {
               type: 'slot',
               slotId: nextAvailableSlotId(section),
               widgetId
            }
         ]
      }));
   }

   const newSectionId = nextAvailableSectionId(sections, sectionId);
   const newSection: PageSection = {
      type: 'widgets',
      sectionId: newSectionId,
      direction: 'vertical',
      items: [{ type: 'slot', slotId: 'slot-1', widgetId }]
   };
   return sections.flatMap(section =>
      section.sectionId === sectionId ? [section, newSection] : [section]
   );
}

export function placeWidgetMutation(
   sections: PageSection[],
   sectionId: string,
   slotId: string | undefined,
   widgetId: string
): PageSection[] {
   const resolvedSlot = slotId ?? firstSlot(sections, sectionId);
   return updateSectionMutation(sections, sectionId, current => ({
      ...current,
      items:
         (current.items?.length ?? 0) === 0
            ? [{ type: 'slot', slotId: resolvedSlot, widgetId }]
            : (current.items ?? []).map(item =>
                 item.type === 'slot' && item.slotId === resolvedSlot
                    ? { ...item, widgetId }
                    : item
              )
   }));
}

export function removeWidgetMutation(
   sections: PageSection[],
   sectionId: string,
   slotId: string
): PageSection[] {
   return updateSectionMutation(sections, sectionId, current => ({
      ...current,
      items: (current.items ?? []).map(item =>
         item.type === 'slot' && item.slotId === slotId
            ? { ...item, widgetId: undefined, requiredPermissions: undefined }
            : item
      )
   }));
}

export function removeSlotMutation(
   sections: PageSection[],
   sectionId: string,
   slotId: string
): PageSection[] {
   return updateSectionMutation(sections, sectionId, current => ({
      ...current,
      items: (current.items ?? []).filter(
         item => item.type !== 'slot' || item.slotId !== slotId
      )
   }));
}

export function appendCategoryMutation(
   sections: PageSection[],
   sectionId: string,
   categoryKey: string
): PageSection[] {
   const current = sections.find(section => section.sectionId === sectionId);
   if (!current || current.type !== 'widgets') return sections;

   const hasCategory = (current.items ?? []).some(
      item => item.type === 'category' && item.categoryKey === categoryKey
   );
   if (hasCategory) return sections;

   const hasOnlyEmptySlot =
      current.items?.length === 1 &&
      current.items[0].type === 'slot' &&
      !current.items[0].widgetId;

   if (hasOnlyEmptySlot) {
      return updateSectionMutation(sections, sectionId, section => ({
         ...section,
         items: [{ type: 'category', categoryKey }]
      }));
   }

   if (current.direction === 'horizontal') {
      return updateSectionMutation(sections, sectionId, section => ({
         ...section,
         items: [...(section.items ?? []), { type: 'category', categoryKey }]
      }));
   }

   const newSectionId = nextAvailableSectionId(sections, sectionId);
   const newSection: PageSection = {
      type: 'widgets',
      sectionId: newSectionId,
      direction: 'vertical',
      items: [{ type: 'category', categoryKey }]
   };
   return sections.flatMap(section =>
      section.sectionId === sectionId ? [section, newSection] : [section]
   );
}

export function removeCategoryMutation(
   sections: PageSection[],
   sectionId: string,
   categoryKey: string
): PageSection[] {
   return updateSectionMutation(sections, sectionId, current => ({
      ...current,
      items: (current.items ?? []).filter(
         item => item.type !== 'category' || item.categoryKey !== categoryKey
      )
   }));
}

export function resolveKycVisibility(item: PageItem): PageKycVisibility {
   return (
      item.kycVisibility ?? (item.allowWithoutKyc === true ? 'all' : 'verified')
   );
}

export function setKycVisibilityMutation(
   sections: PageSection[],
   sectionId: string,
   target: PageItem,
   kycVisibility: PageKycVisibility
): PageSection[] {
   return updateSectionMutation(sections, sectionId, current => ({
      ...current,
      items: (current.items ?? []).map(item => {
         const matches =
            item.type === target.type &&
            (item.type === 'slot'
               ? target.type === 'slot' && item.slotId === target.slotId
               : target.type === 'category' &&
                 item.categoryKey === target.categoryKey);
         return matches ? { ...item, kycVisibility } : item;
      })
   }));
}

/** Sets the widget permissions of one slot; an empty list removes them. */
export function setSlotPermissionsMutation(
   sections: PageSection[],
   sectionId: string,
   slotId: string,
   requiredPermissions: string[]
): PageSection[] {
   return updateSectionMutation(sections, sectionId, current => ({
      ...current,
      items: (current.items ?? []).map(item =>
         item.type === 'slot' && item.slotId === slotId
            ? {
                 ...item,
                 requiredPermissions: requiredPermissions.length
                    ? requiredPermissions
                    : undefined
              }
            : item
      )
   }));
}

export function updateSectionMutation(
   sections: PageSection[],
   sectionId: string,
   next: (section: PageSection) => PageSection
): PageSection[] {
   return sections.map(item =>
      item.sectionId === sectionId ? next(item) : item
   );
}

export function firstSlot(sections: PageSection[], sectionId: string): string {
   const items = sections.find(item => item.sectionId === sectionId)?.items;
   const slot = items?.find(item => item.type === 'slot');
   return slot?.type === 'slot' ? slot.slotId : 'slot-1';
}

export function isWidgetSection(section: PageSection): boolean {
   return section.type === 'widgets';
}

export function hasEmptyWidgetSection(layout: PageLayout): boolean {
   const sections = layout.sections ?? [];
   const widgetSections = sections.filter(s => s.type === 'widgets');

   if (widgetSections.length === 0) return true;

   return widgetSections.some(section => {
      const items = section.items ?? [];
      const hasWidget = items.some(
         item => item.type === 'slot' && !!item.widgetId
      );
      const hasCategory = items.some(
         item => item.type === 'category' && !!item.categoryKey
      );
      return !hasWidget && !hasCategory;
   });
}

export function createPageSchema(
   pageName: string,
   labelFa: string,
   path: string
): PageLayout {
   return {
      ...blankLayout(),
      path: path || pageName,
      labelFa: labelFa || pageName,
      labelEn: pageName,
      category: 'pages',
      icon: 'PAGE',
      iconType: 'static',
      order: 100,
      showInMenu: true,
      kycVisibility: 'verified',
      visibleRoles: [],
      visibleUsers: [],
      requiredPermissions: []
   } as PageLayout;
}

export function resolvePreviewUrl(
   urlOrKey: string | null,
   apiBase: string
): string | null {
   if (!urlOrKey) return null;
   if (urlOrKey.startsWith('blob:')) return urlOrKey;
   if (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://')) {
      try {
         const parsed = new URL(urlOrKey);
         return parsed.pathname.startsWith('/api/assets/') ||
            parsed.pathname.startsWith('/api/admin/portal-catalog/assets/')
            ? resolvePreviewUrl(`${parsed.pathname}${parsed.search}`, apiBase)
            : null;
      } catch {
         return null;
      }
   }

   if (urlOrKey.startsWith('/api/admin/')) {
      if (apiBase.startsWith('http')) {
         return urlOrKey.replace('/api/admin', apiBase);
      }
      return urlOrKey;
   }

   if (urlOrKey.startsWith('/')) {
      return `${apiBase}${urlOrKey}`;
   }
   return `/api/assets/${encodeURIComponent(urlOrKey)}`;
}

export function buildLayoutPatch(
   value: PageLayout,
   defaultPageName: string,
   apiBase: string
) {
   const normalized = normalizeLayout(value);
   const iconPreviewUrl =
      value.icon && value.icon !== 'PAGE'
         ? resolvePreviewUrl(value.icon, apiBase)
         : null;

   const backgroundPreviewUrl = value.backgroundImage
      ? resolvePreviewUrl(value.backgroundImage, apiBase)
      : null;

   return {
      normalized,
      iconPreviewUrl,
      backgroundPreviewUrl,
      activeSection: normalized.sections[0]?.sectionId ?? 'main-widgets',
      patch: {
         path: value.path ?? defaultPageName,
         category: value.category ?? 'pages',
         icon: value.icon ?? 'PAGE',
         iconType: value.iconType ?? 'static',
         backgroundImage: value.backgroundImage ?? '',
         backgroundColor: value.backgroundColor ?? '',
         fullBleed: value.fullBleed ?? false,
         padding: value.padding ?? '',
         hasActionBar: !!value.actionBar,
         actionBar: value.actionBar ?? null,
         actionBarFixed: value.actionBar?.fixed ?? false,
         actionBarBackgroundColor: value.actionBar?.backgroundColor ?? '',
         order: value.order ?? 100,
         labelFa: value.labelFa ?? defaultPageName,
         labelEn: value.labelEn ?? defaultPageName,
         showInMenu: value.showInMenu ?? true,
         kycVisibility: value.kycVisibility ?? 'verified',
         requiredPermissions: value.requiredPermissions ?? [],
         schema: JSON.stringify(normalized, null, 2)
      }
   };
}

export function getPreferredWidgetReleases(
   releases: WidgetRelease[],
   labelResolver: (id: string) => string
): WidgetRelease[] {
   const grouped = new Map<string, WidgetRelease[]>();
   for (const release of releases) {
      if (release.status !== 'active') continue;
      grouped.set(release.widgetId, [
         ...(grouped.get(release.widgetId) ?? []),
         release
      ]);
   }
   return [...grouped.values()]
      .map(items => pickPreferredRelease(items))
      .sort((a, b) =>
         labelResolver(a.widgetId).localeCompare(labelResolver(b.widgetId))
      );
}

function pickPreferredRelease(releases: WidgetRelease[]): WidgetRelease {
   return [...releases].sort(
      (a, b) =>
         channelRank(a.channel) - channelRank(b.channel) ||
         b.version.localeCompare(a.version, undefined, { numeric: true })
   )[0];
}

function channelRank(channel: WidgetRelease['channel']): number {
   return (
      {
         stable: 0,
         canary: 1,
         blue: 2,
         green: 3
      } satisfies Record<WidgetRelease['channel'], number>
   )[channel];
}

export function widgetReleaseSummary(w: WidgetRelease): string {
   const parts = [
      w.version,
      w.channel,
      w.rolloutPercent !== undefined && w.rolloutPercent !== null
         ? `${w.rolloutPercent}%`
         : null,
      w.elementTag
   ];
   return parts.filter(Boolean).join(' · ');
}

export function widgetStatusKey(widget: WidgetRelease): string {
   return `control.release.status.${widget.status}`;
}

export function widgetChannelKey(widget: WidgetRelease): string {
   return `control.release.channel.${widget.channel}`;
}
