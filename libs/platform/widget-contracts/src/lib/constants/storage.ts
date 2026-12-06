/** Native secure-storage intents exposed by the Portal Shell to approved widgets. */
export const WIDGET_STORAGE_ACTIONS = {
   get: 'device.storage.get',
   set: 'device.storage.set',
   remove: 'device.storage.remove',
   clear: 'device.storage.clear'
} as const;

export const WIDGET_STORAGE_KEYS = {
   digitalSign: 'digital_sign_state',
   promissoryNotes: 'promissory_notes_state'
} as const;

/** Enough for certificate state while keeping the native bridge bounded. */
export const WIDGET_STORAGE_MAX_VALUE_BYTES = 64 * 1024;
