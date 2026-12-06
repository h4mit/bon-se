import type {
   WidgetKind,
   WidgetRelease,
   WidgetReleaseChannel,
   WidgetReleaseStatus
} from '@metabase-workspace/control/contracts';
import type { WidgetReleaseEntity } from '../schema/index';

/**
 * Published widget builds. Releases are returned with public asset URLs for
 * artifacts stored in object storage.
 */
export abstract class WidgetReleaseRepository {
   /** All releases (of one widget when given), newest first per widget. */
   abstract list(widgetId?: string): Promise<WidgetReleaseEntity[]>;

   /** The preferred active release of a widget, optionally of one kind. */
   abstract active(
      widgetId: string,
      kind?: WidgetKind
   ): Promise<WidgetReleaseEntity | null>;

   abstract get(
      widgetId: string,
      version: string
   ): Promise<WidgetReleaseEntity | null>;

   abstract upsert(release: WidgetRelease): Promise<void>;

   /**
    * Moves `version` to `channel`; the release that held it becomes canary.
    * @returns false, changing nothing, when the release does not exist.
    */
   abstract setChannel(
      widgetId: string,
      version: string,
      channel: WidgetReleaseChannel
   ): Promise<boolean>;

   abstract setStatus(
      widgetId: string,
      version: string,
      status: WidgetReleaseStatus
   ): Promise<void>;

   abstract delete(widgetId: string, version: string): Promise<void>;

   abstract exists(widgetId: string): Promise<boolean>;
}
