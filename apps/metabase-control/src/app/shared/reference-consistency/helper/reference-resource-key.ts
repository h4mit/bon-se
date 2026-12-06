export const pageReferenceKey = (
   portalName: string,
   pageName: string
): string => `page:${portalName}:${pageName}`;

export const widgetReferenceKey = (widgetId: string): string =>
   `widget:${widgetId}`;
