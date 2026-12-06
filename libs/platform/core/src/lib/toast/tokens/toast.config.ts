import type { ToastConfig } from '../types/toast.config.types';
import { InjectionToken } from '@angular/core';

export const DEFAULT_TOAST_CONFIG: ToastConfig = {
   position: 'top-center'
};

/**
 * Presentation-only options for the shared Teyf toast host.
 * Application roots may override this token without changing interceptors.
 */
export const TOAST_CONFIG = new InjectionToken<ToastConfig>('TOAST_CONFIG', {
   factory: () => DEFAULT_TOAST_CONFIG
});
