import type { Router } from '@angular/router';

export type RouterNavigation = Pick<
   Router,
   'navigateByUrl' | 'parseUrl' | 'serializeUrl' | 'url'
>;
