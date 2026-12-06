import { type Request } from 'express';
import {
   type SupportedLocale,
   type OmniChannel
} from '@bon3/control-contracts';

export interface PortalContextValue {
   lang?: SupportedLocale;
   portalName?: string;
   pageName?: string;
   channel?: OmniChannel;
}

export type RequestWithPortalContext = Request & {
   portalContext?: PortalContextValue;
};
