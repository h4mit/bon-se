import type { RouteMetaKey } from '../types/route-meta.repository.types';
import type { SupportedLocale } from '@metabase-workspace/control/contracts';
import type { RouteMetaEntity } from '../../schema/index';

/** SEO/route metadata of portal pages, one record per locale and page. */
export abstract class RouteMetaRepository {
   abstract upsert(
      key: RouteMetaKey,
      path: string,
      metaJson: Record<string, unknown>
   ): Promise<void>;

   abstract list(
      portalName: string,
      lang: SupportedLocale
   ): Promise<RouteMetaEntity[]>;

   abstract deletePage(portalName: string, pageName: string): Promise<void>;
}
