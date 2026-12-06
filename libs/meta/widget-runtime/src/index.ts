/**
 * Public API surface of @metabase-workspace/meta/widget-runtime.
 *
 * Consumers import from this entry point:
 *   import { WidgetHostComponent, WidgetRegistryService } from '@metabase-workspace/meta/widget-runtime';
 */

// Original generated component (kept for backwards compatibility)
export * from './lib/widget-runtime/widget-runtime';

// Registry
export {
   normalizeWidgetScriptUrl,
   WidgetRegistryService
} from './lib/registry/services/widget-registry.service';

// Script loader (exported so consumers can pre-load scripts if needed)
export { ScriptLoaderService } from './lib/loader/services/script-loader.service';
export type { ScriptLoadResult } from './lib/loader/types/script-loader.service.types';
export { WidgetStyleScopeService } from './lib/loader/services/widget-style-scope.service';
export { WidgetRuntimePreloader } from './lib/loader/services/widget-runtime-preloader.service';
export { WidgetLoaderService } from './lib/loader/services/widget-loader.service';
export type { WidgetResolution } from './lib/loader/types/widget-loader.service.types';

// Host component — the main thing consumers put in their templates
export { WidgetHostComponent } from './lib/host/widget-host.component';
