import { Pipe, PipeTransform } from '@angular/core';
import { metabaseApiUrl } from '../api/utils/metabase-api-url';

@Pipe({
   name: 'assetUrl',
   standalone: true
})
export class AssetUrlPipe implements PipeTransform {
   transform(urlOrKey: string | null | undefined): string | null {
      if (!urlOrKey) return null;
      if (urlOrKey.startsWith('blob:')) return urlOrKey;
      if (urlOrKey.startsWith('data:')) return urlOrKey;
      if (urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://'))
         return urlOrKey;

      const apiBase = metabaseApiUrl('').replace(/\/api\/?$/, '');

      if (urlOrKey.startsWith('/api/')) {
         if (apiBase && apiBase.startsWith('http')) {
            return `${apiBase}${urlOrKey}`;
         }
         return urlOrKey;
      }

      if (urlOrKey.startsWith('/')) {
         return `${apiBase}${urlOrKey}`;
      }

      return `${apiBase}/api/assets/${encodeURIComponent(urlOrKey)}`;
   }
}
