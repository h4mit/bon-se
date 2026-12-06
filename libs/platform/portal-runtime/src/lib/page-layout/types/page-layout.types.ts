import { RenderedBon3Page } from '@bon3/control-client';

/** A rendered page and the viewer (user, roles, KYC level) it was built for. */
export interface LoadedPage {
   page: RenderedBon3Page | null;
   viewer: string;
}
