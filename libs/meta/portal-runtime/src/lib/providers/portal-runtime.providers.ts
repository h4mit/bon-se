import type { Provider } from '@angular/core';
import { CONTROL_CLIENT_RUNTIME } from '@metabase-workspace/control/client';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';

/** Host configuration for page, menu and service clients using the loaded portal context. */
export const PORTAL_RUNTIME_PROVIDERS: Provider[] = [
   { provide: CONTROL_CLIENT_RUNTIME, useExisting: RuntimeConfigService }
];
