import type {
   PortalLayoutSchema,
   PortalPageMeta
} from '@bon3/control-contracts';
import type { PortalPageEntity } from '../../schema/portal.schema';

export function draftSchema(schema: PortalLayoutSchema): PortalLayoutSchema {
   return {
      layout: schema.layout,
      sections: schema.sections.map(section => ({
         ...section,
         direction:
            section.direction ??
            ((section.items?.length ?? 0) > 1 ? 'horizontal' : 'vertical')
      })),
      ...(schema.backgroundImage === undefined
         ? {}
         : { backgroundImage: schema.backgroundImage }),
      ...(schema.backgroundColor === undefined
         ? {}
         : { backgroundColor: schema.backgroundColor }),
      ...(schema.fullBleed === undefined
         ? {}
         : { fullBleed: schema.fullBleed }),
      ...(schema.padding === undefined ? {} : { padding: schema.padding }),
      ...(schema.actionBar === undefined ? {} : { actionBar: schema.actionBar })
   };
}

export function draftPageValues(
   pageName: string,
   schema: PortalLayoutSchema,
   widgets: string[],
   current?: PortalPageEntity,
   meta?: Partial<PortalPageMeta>
) {
   return {
      pageName,
      path: meta?.path ?? current?.path ?? pageName,
      category: meta?.category ?? current?.category ?? 'pages',
      icon: meta?.icon ?? current?.icon ?? 'PAGE',
      iconType:
         meta?.iconType ??
         (meta?.icon !== undefined && meta.icon !== current?.icon
            ? 'static'
            : (current?.iconType ?? 'static')),
      order: meta?.order ?? current?.order ?? 100,
      labelFa: meta?.labelFa ?? current?.labelFa ?? pageName,
      labelEn: meta?.labelEn ?? current?.labelEn ?? pageName,
      showInMenu: meta?.showInMenu ?? current?.showInMenu ?? false,
      kycVisibility:
         meta?.kycVisibility ?? current?.kycVisibility ?? 'verified',
      visibleRoles: meta?.visibleRoles ?? current?.visibleRoles ?? [],
      visibleUsers: meta?.visibleUsers ?? current?.visibleUsers ?? [],
      requiredPermissions:
         meta?.requiredPermissions ?? current?.requiredPermissions ?? [],
      draftSchema: schema,
      publishedSchema: current?.publishedSchema ?? {},
      status: current?.status ?? 'draft',
      version: current?.version ?? 1,
      widgets
   };
}

export function draftSet(
   page: ReturnType<typeof draftPageValues>,
   current: PortalPageEntity,
   meta?: Partial<PortalPageMeta>
): Record<string, unknown> {
   return Object.fromEntries(
      Object.entries(page)
         .filter(
            ([key]) =>
               key === 'draftSchema' ||
               key === 'widgets' ||
               (key === 'iconType' &&
                  meta?.icon !== undefined &&
                  meta.icon !== current.icon) ||
               meta?.[key as keyof PortalPageMeta] !== undefined
         )
         .map(([key, value]) => [`pages.$.${key}`, value])
   );
}
