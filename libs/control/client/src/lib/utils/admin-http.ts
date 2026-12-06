import type { ApiEnvelope } from '../types/admin-http.types';
import { HttpHeaders } from '@angular/common/http';

/** Returns the payload of a control API response, enveloped or not. */
export function unwrapEnvelope<T>(response: T | ApiEnvelope<T>): T {
   return (response as ApiEnvelope<T>).data ?? (response as T);
}

/** Credentials plus the double-submit CSRF header admin writes require. */
export function adminWriteOptions(): {
   withCredentials: boolean;
   headers?: HttpHeaders;
} {
   const csrf = cookieValue('b3_csrf');
   const headers = csrf ? new HttpHeaders({ 'x-csrf-token': csrf }) : undefined;
   return { withCredentials: true, headers };
}

function cookieValue(name: string): string | undefined {
   if (typeof document === 'undefined') return undefined;
   const value = document.cookie
      .split(';')
      .map(v => v.trim())
      .find(v => v.startsWith(`${name}=`));
   if (!value) return undefined;
   return decodeURIComponent(value.split('=').slice(1).join('='));
}
