import type { SupportedLocale } from '@metabase-workspace/control/contracts';

export interface RouteMetaKey {
   portalName: string;
   lang: SupportedLocale;
   pageName: string;
}
