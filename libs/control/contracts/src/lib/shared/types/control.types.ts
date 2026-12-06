/** @deprecated Legacy page-state contract retained for external type compatibility. */
export interface PortalPage {
   pageName: string;
   schema: Record<string, unknown>;
   widgets: string[];
}

/** @deprecated Legacy page-state contract retained for external type compatibility. */
export interface PortalState {
   portalName: string;
   pages: Record<string, PortalPage>;
   routes: string[];
}

export interface WidgetVersionRecord {
   widgetId: string;
   version: string;
}

export interface WidgetServiceBindingRecord {
   portalName: string;
   widgetId: string;
   serviceId: string;
   methods: string[];
   queryParams: string[];
   intentActions: string[];
}
