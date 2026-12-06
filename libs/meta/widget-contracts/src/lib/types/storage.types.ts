import type {
   WIDGET_STORAGE_ACTIONS,
   WIDGET_STORAGE_KEYS
} from '../constants/storage';

export type WidgetStorageAction =
   (typeof WIDGET_STORAGE_ACTIONS)[keyof typeof WIDGET_STORAGE_ACTIONS];

export type WidgetStorageKey =
   (typeof WIDGET_STORAGE_KEYS)[keyof typeof WIDGET_STORAGE_KEYS];

export interface WidgetStorageKeyPolicy {
   key: WidgetStorageKey;
   owners: readonly RegExp[];
   readers: readonly RegExp[];
}

export interface WidgetStorageKeyRequest {
   key: string;
}

export interface WidgetStorageSetRequest extends WidgetStorageKeyRequest {
   value: string;
}

export interface WidgetStorageValueResponse {
   value: string | null;
}

export interface WidgetStorageMutationResponse {
   success: boolean;
}
