import { inject, Injectable } from '@angular/core';
import { isSupportedImageAssetMetadata } from '@metabase-workspace/control/validators';
import { ToastService } from '@metabase-workspace/meta/core';
import type { ActionBarUpload } from '../types/page-layout-builder.types';
import { isDotLottieFile } from '../utils/page-layout-builder.files';
import { PageLayoutBuilderApi } from './page-layout-builder.api';

/** Uploads an action-bar logo or shortcut icon: an image or a `.lottie`. */
@Injectable({ providedIn: 'root' })
export class ActionBarAssetUpload {
   private readonly api = inject(PageLayoutBuilderApi);
   private readonly toast = inject(ToastService);

   async upload(
      event: Event,
      portalName: string,
      pageName: string
   ): Promise<ActionBarUpload | undefined> {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      input.value = '';
      const lottie = !!file && isDotLottieFile(file);
      if (!file) return undefined;
      if (!lottie && !isSupportedImageAssetMetadata(file.name, file.type)) {
         this.toast.error(
            'این فایل پشتیبانی نمی‌شود. یک تصویر (SVG، PNG، WEBP، JPG) یا انیمیشن ‎.lottie انتخاب کنید.'
         );
         return undefined;
      }
      try {
         const result = await this.api.uploadIcon(portalName, pageName, file);
         return { url: result.key, type: lottie ? 'lottie' : 'static' };
      } catch {
         this.toast.error(
            'فایل بارگذاری نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.'
         );
         return undefined;
      }
   }
}
