import { CONTROL_AUDIT_MESSAGES } from './messages-control-audit';
import { PORTAL_LOCALIZATION_MESSAGES } from '../utils/localization-messages';
import type { LocalizationMessages } from '../types/localization-messages.types';
import { CONTROL_AUTH_MESSAGES } from './messages-control-auth';
import { CONTROL_REGISTRY_MESSAGES } from './messages-control-registry';
import { CONTROL_DOCS_MESSAGES } from './messages-control-docs';
import { CONTROL_MESSAGES } from './messages-control';
import { CONTROL_PAGE_MESSAGES } from './messages-control-pages';
import { CONTROL_PORTAL_MESSAGES } from './messages-control-portals';
import { CONTROL_THEME_MESSAGES } from './messages-control-theme';
import { CONTROL_WIDGET_MESSAGES } from './messages-control-widgets';

export const CONTROL_LOCALIZATION_MESSAGES: LocalizationMessages = {
   ...PORTAL_LOCALIZATION_MESSAGES,
   ...CONTROL_MESSAGES,
   ...CONTROL_DOCS_MESSAGES,
   ...CONTROL_REGISTRY_MESSAGES,
   ...CONTROL_AUTH_MESSAGES,
   ...CONTROL_AUDIT_MESSAGES,
   ...CONTROL_PAGE_MESSAGES,
   ...CONTROL_PORTAL_MESSAGES,
   ...CONTROL_THEME_MESSAGES,
   ...CONTROL_WIDGET_MESSAGES
};
