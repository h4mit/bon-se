import { inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import { CanActivateFn, Router } from '@angular/router';
import {
   MetabasePageAccessError,
   MetabasePageService
} from '@metabase-workspace/control/client';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';

const PAGE_ACCESS_ROUTES: Record<MetabasePageAccessError['code'], string> = {
   kyc_required: 'kyc-required',
   kyc_level_forbidden: 'kyc-level-forbidden',
   page_forbidden: 'page-forbidden'
};

export const portalPageAccessGuard: CanActivateFn = async route => {
   const router = inject(Router);
   const runtime = inject(RuntimeConfigService);
   const pages = inject(MetabasePageService);
   const pagePath = route.paramMap.get('pagePath');
   if (!pagePath) return false;

   const currentNav = router.getCurrentNavigation();
   const queryParams =
      currentNav?.extractedUrl?.queryParams ??
      currentNav?.initialUrl?.queryParams ??
      {};
   const preview =
      queryParams['preview'] !== undefined ||
      (typeof window !== 'undefined' &&
         new URLSearchParams(window.location.search).has('preview'));

   try {
      const page = await firstValueFrom(pages.rendered(pagePath, preview));
      if (
         !preview &&
         page?.kyc?.enabled === true &&
         page.kyc.verified === false &&
         page.schema.sections.length === 0 &&
         !page.schema.actionBar
      ) {
         return router.parseUrl(runtime.portalRoute('kyc-required'));
      }
      return page ? true : router.parseUrl('/not-found');
   } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
         return router.parseUrl(runtime.portalRoute('login'));
      }
      if (error instanceof MetabasePageAccessError) {
         return router.parseUrl(
            runtime.portalRoute(PAGE_ACCESS_ROUTES[error.code])
         );
      }
      return router.parseUrl('/not-found');
   }
};
