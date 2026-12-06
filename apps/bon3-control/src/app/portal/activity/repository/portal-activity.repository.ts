import type { AnalyticsEntity } from '../../schema/index';

/** Usage events recorded per portal page. */
export abstract class PortalActivityRepository {
   abstract track(portal: string, page: string, action: string): Promise<void>;

   /** The most recent events of a portal, newest first. */
   abstract recent(portal: string): Promise<AnalyticsEntity[]>;
}
