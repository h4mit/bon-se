import type { SUPPORTED_LOCALES } from '../utils/validators';
import type { OMNI_CHANNELS } from '../utils/validators';

export type SupportedLocaleValue = (typeof SUPPORTED_LOCALES)[number];

export type OmniChannelValue = (typeof OMNI_CHANNELS)[number];
