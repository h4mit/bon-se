import {
   WIDGET_STORAGE_ACTIONS,
   WIDGET_STORAGE_KEYS
} from '../constants/storage';
import type {
   WidgetStorageAction,
   WidgetStorageKey,
   WidgetStorageKeyPolicy
} from '../types/storage.types';

const VERSIONED_RELEASE = String.raw`-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?`;
const LOAN_WIDGET = new RegExp(`^widget-loan${VERSIONED_RELEASE}$`);
const DIGITAL_SIGN_WIDGET = new RegExp(
   `^widget-digital-sign${VERSIONED_RELEASE}$`
);

/**
 * Loan temporarily owns digital-sign state. When the standalone signing widget
 * ships, move Loan from owners to readers without changing the intent contract.
 */
const STORAGE_POLICIES: readonly WidgetStorageKeyPolicy[] = [
   {
      key: WIDGET_STORAGE_KEYS.digitalSign,
      owners: [LOAN_WIDGET, DIGITAL_SIGN_WIDGET],
      readers: []
   },
   {
      key: WIDGET_STORAGE_KEYS.promissoryNotes,
      owners: [LOAN_WIDGET],
      readers: []
   }
];

export function canUseWidgetStorage(
   sourceServiceId: string,
   action: WidgetStorageAction,
   key: string
): boolean {
   const policy = STORAGE_POLICIES.find(candidate => candidate.key === key);
   if (!policy) return false;
   if (policy.owners.some(pattern => pattern.test(sourceServiceId)))
      return true;
   return (
      action === WIDGET_STORAGE_ACTIONS.get &&
      policy.readers.some(pattern => pattern.test(sourceServiceId))
   );
}

export function widgetStorageManagedKeys(
   sourceServiceId: string
): readonly WidgetStorageKey[] {
   return STORAGE_POLICIES.filter(policy =>
      policy.owners.some(pattern => pattern.test(sourceServiceId))
   ).map(policy => policy.key);
}

export const ALL_WIDGET_STORAGE_KEYS: readonly WidgetStorageKey[] =
   STORAGE_POLICIES.map(policy => policy.key);
