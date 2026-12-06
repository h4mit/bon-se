import { RenderedMetabasePage } from '@metabase-workspace/control/client';

/** A rendered page and the viewer (user, roles, KYC level) it was built for. */
export interface LoadedPage {
   page: RenderedMetabasePage | null;
   viewer: string;
}
