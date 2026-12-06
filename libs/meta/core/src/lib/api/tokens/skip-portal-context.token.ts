import { HttpContextToken } from '@angular/common/http';

/** Requests that resolve a portal must not carry a portal selected beforehand. */
export const SKIP_PORTAL_CONTEXT = new HttpContextToken<boolean>(() => false);
