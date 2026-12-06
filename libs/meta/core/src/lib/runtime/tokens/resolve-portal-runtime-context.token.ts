import { InjectionToken } from '@angular/core';
export const RESOLVE_PORTAL_RUNTIME_CONTEXT = new InjectionToken<boolean>(
   'RESOLVE_PORTAL_RUNTIME_CONTEXT',
   { factory: () => true }
);
