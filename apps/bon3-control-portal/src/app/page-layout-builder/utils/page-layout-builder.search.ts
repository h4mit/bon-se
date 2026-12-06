import type {
   SearchableWidget,
   SearchableCategory,
   AssignedWidget
} from '../types/page-layout-builder.search.types';
import type { PageLayout } from '../types/page-layout-builder.types';

function includesQuery(
   query: string,
   ...values: (string | undefined)[]
): boolean {
   return values.some(value => (value || '').toLowerCase().includes(query));
}

function normalized(query: string): string {
   return query.toLowerCase().trim();
}

/** Widgets whose display name or id contains `query` (case-insensitive). */
export function filterWidgets<T extends SearchableWidget>(
   widgets: T[],
   query: string
): T[] {
   const q = normalized(query);
   if (!q) return widgets;
   return widgets.filter(widget =>
      includesQuery(q, widget.displayName, widget.widgetId)
   );
}

/** Categories whose labels or key contain `query` (case-insensitive). */
export function filterCategories<T extends SearchableCategory>(
   categories: T[],
   query: string
): T[] {
   const q = normalized(query);
   if (!q) return categories;
   return categories.filter(category =>
      includesQuery(q, category.labelFa, category.labelEn, category.key)
   );
}

/** A copy of `items` with the item at `from` moved to `to`. */
export function moveItem<T>(
   items: readonly T[],
   from: number,
   to: number
): T[] {
   const next = [...items];
   const [moved] = next.splice(from, 1);
   next.splice(to, 0, moved);
   return next;
}

/** Every slot of the layout that has a widget, with its display label. */
export function assignedWidgets(
   layout: PageLayout,
   label: (widgetId: string) => string
): AssignedWidget[] {
   return layout.sections.flatMap(section =>
      (section.items ?? []).flatMap(item =>
         item.type === 'slot' && item.widgetId
            ? [
                 {
                    sectionId: section.sectionId,
                    slotId: item.slotId,
                    widgetId: item.widgetId,
                    label: label(item.widgetId)
                 }
              ]
            : []
      )
   );
}
