import { inject, Injectable } from '@angular/core';
import { RuntimeConfigService } from '../../runtime/services/runtime-config';
import { LOCALIZATION_MESSAGES } from '../utils/localization-messages';
import { EN_MESSAGES } from '../constants/messages-en.generated';

@Injectable({ providedIn: 'root' })
export class LocalizationService {
   private readonly messages = inject(LOCALIZATION_MESSAGES);
   private readonly runtime = inject(RuntimeConfigService);

   t(key: string, params?: Record<string, string | number>): string {
      const template =
         (this.runtime.config().locale === 'en' ? EN_MESSAGES[key] : null) ??
         this.messages[key] ??
         key;
      if (!params) return template;
      return template.replace(
         /:([A-Za-z]\w*):/g,
         (_, name) => `${params[name] ?? ''}`
      );
   }

   getAllMessages(): Record<string, string> {
      return { ...this.messages };
   }
}
