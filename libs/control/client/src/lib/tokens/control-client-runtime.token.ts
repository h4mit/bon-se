import { InjectionToken } from '@angular/core';
import type { ControlClientRuntime } from '../types/control-client-runtime.types';

/** Each host must explicitly provide its validated runtime context. */
export const CONTROL_CLIENT_RUNTIME = new InjectionToken<ControlClientRuntime>(
   'CONTROL_CLIENT_RUNTIME'
);
