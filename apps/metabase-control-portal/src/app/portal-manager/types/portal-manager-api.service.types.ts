import { type WidgetReleaseItem } from '@metabase-workspace/control/client';
import { type PortalItem } from './portal-manager.types';

export interface DataEnvelope<T> {
   data?: T;
}

export interface PortalManagerData {
   portals: PortalItem[];
   authenticationWidgets: WidgetReleaseItem[];
}

export interface UploadedPortalLogo {
   key: string;
   url: string;
}
