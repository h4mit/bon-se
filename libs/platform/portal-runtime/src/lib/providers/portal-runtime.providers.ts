import type { Provider } from '@angular/core';
import { CONTROL_CLIENT_RUNTIME } from '@bon3/control-client';
import { RuntimeConfigService } from '@bon3/core';

/** Host configuration for page, menu and service clients using the loaded portal context. */
export const PORTAL_RUNTIME_PROVIDERS: Provider[] = [
   { provide: CONTROL_CLIENT_RUNTIME, useExisting: RuntimeConfigService }
];
