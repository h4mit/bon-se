import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ServiceCategoryService } from '@metabase-workspace/control/client';
import {
   ToastService,
   LocalizationService
} from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';

function clean(path: string): string {
   return path.replace(/^\/+/, '').replace(/\/+$/, '');
}

export const serviceMenuAccessGuard: CanActivateFn = async route => {
   const router = inject(Router);
   const menu = inject(ServiceCategoryService);
   const toast = inject(ToastService);
   const i18n = inject(LocalizationService);

   const serviceKey = route.paramMap.get('serviceKey');
   const path = serviceKey ? `services/${serviceKey}` : '';
   if (!path) return true;
   const items: { route: string }[] = [];
   try {
      const categories = await firstValueFrom(menu.listVisible());
      for (const cat of categories) {
         items.push(...cat.services);
      }
   } catch {
      return true;
   }
   if (!items.length) return true;
   const allowed = items.some(item => {
      const routePath = clean(item.route);
      return routePath === path || routePath.endsWith(`/${path}`);
   });

   if (!allowed) {
      toast.error(
         i18n.t('control.errors.access_denied') ||
            'شما به این خدمت دسترسی ندارید'
      );
      return router.parseUrl('/');
   }

   return true;
};
