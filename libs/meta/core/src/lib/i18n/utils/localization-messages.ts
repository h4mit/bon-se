import type { LocalizationMessages } from '../types/localization-messages.types';
import { InjectionToken } from '@angular/core';
import { FEATURE_MESSAGES } from '../constants/messages-features';
import { OPS_MESSAGES } from '../constants/messages-ops';
import { UI_MESSAGES } from '../constants/messages-ui';

export const PORTAL_LOCALIZATION_MESSAGES: LocalizationMessages = {
   ...UI_MESSAGES,
   ...OPS_MESSAGES,
   ...FEATURE_MESSAGES
};

export const LOCALIZATION_MESSAGES = new InjectionToken<LocalizationMessages>(
   'LOCALIZATION_MESSAGES',
   {
      providedIn: 'root',
      factory: () => PORTAL_LOCALIZATION_MESSAGES
   }
);
