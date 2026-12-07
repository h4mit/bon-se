import type { PortalLayoutSchema } from '@bon3/control-contracts';
import {
   pageReferenceKey,
   widgetReferenceKey
} from '../../../shared/reference-consistency/helper/reference-resource-key';

export function valuePath(metadata: object): string | undefined {
   if (!('path' in metadata) || typeof metadata.path !== 'string') {
      return undefined;
   }
   return metadata.path;
}

export function normalizeRoute(value: string): string {
   return value.replace(/^\/+|\/+$/g, '');
}

export function layoutReferenceKeys(
   portalName: string,
   pageName: string,
   schema: PortalLayoutSchema
): string[] {
   const pageNames = actionBarPageNames(schema);
   const widgetIds = layoutWidgetIds(schema);
   return [
      pageReferenceKey(portalName, pageName),
      ...pageNames.map(target => pageReferenceKey(portalName, target)),
      ...widgetIds.map(widgetReferenceKey)
   ];
}

export function actionBarPageNames(schema: PortalLayoutSchema): string[] {
   return [
      schema.actionBar?.logo?.pageName,
      schema.actionBar?.left?.pageName,
      schema.actionBar?.right?.pageName
   ].filter((value): value is string => Boolean(value));
}

export function layoutWidgetIds(schema: PortalLayoutSchema): string[] {
   return schema.sections.flatMap(section =>
      (section.items ?? []).flatMap(item =>
         item.type === 'slot' && item.widgetId ? [item.widgetId] : []
      )
   );
}
