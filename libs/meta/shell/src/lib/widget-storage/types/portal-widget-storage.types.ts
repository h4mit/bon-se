import type {
   WidgetStorageMutationResponse,
   WidgetStorageValueResponse
} from '@metabase-workspace/meta/widget-contracts';

export interface PortalWidgetStorageNativePlugin {
   get(options: {
      scope: string;
      key: string;
   }): Promise<WidgetStorageValueResponse>;
   set(options: {
      scope: string;
      key: string;
      value: string;
   }): Promise<WidgetStorageMutationResponse>;
   remove(options: {
      scope: string;
      key: string;
   }): Promise<WidgetStorageMutationResponse>;
}
