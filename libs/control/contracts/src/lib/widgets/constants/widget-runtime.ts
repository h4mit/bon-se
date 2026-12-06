/** Runtime compatibility carried in widget release metadata at upload time. */
export const PORTAL_WIDGET_RUNTIME = Object.freeze({
   id: 'bon3-angular',
   version: '3.0.0'
});

/** Older metadata and widgets which do not declare this runtime stay readable. */
export function supportsWidgetReleaseRuntime(value: unknown): boolean {
   if (!value || typeof value !== 'object' || !('id' in value)) return true;
   return (
      value.id !== PORTAL_WIDGET_RUNTIME.id ||
      ('version' in value && value.version === PORTAL_WIDGET_RUNTIME.version)
   );
}
