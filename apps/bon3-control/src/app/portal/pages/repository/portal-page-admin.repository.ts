/** Page catalog persistence for the page builder. */
export abstract class PortalPageAdminRepository {
   /** Page metadata and draft sections, ordered by `order`. */
   abstract list(portalName: string): Promise<Record<string, unknown>[]>;

   abstract delete(
      portalName: string,
      pageName: string,
      expectedDraftRevision: string
   ): Promise<void>;

   abstract isPageInServiceMenu(
      portalName: string,
      pageIdentifiers: readonly string[]
   ): Promise<boolean>;

   abstract isPageInActionBar(
      portalName: string,
      pageName: string
   ): Promise<boolean>;

   abstract setMenuVisibility(
      portalName: string,
      pageName: string,
      showInMenu: boolean,
      expectedDraftRevision: string
   ): Promise<void>;

   /** Publishes or deactivates the page and its menu entries together. */
   abstract setActive(
      portalName: string,
      pageName: string,
      isActive: boolean,
      expectedDraftRevision: string
   ): Promise<void>;

   abstract isWidgetInUse(widgetId: string): Promise<boolean>;

   abstract isAuthenticationWidgetInUse(widgetId: string): Promise<boolean>;
}
