import { Capacitor, registerPlugin } from '@capacitor/core';
import { Injectable } from '@angular/core';
import type {
   WidgetStorageMutationResponse,
   WidgetStorageValueResponse
} from '@metabase-workspace/meta/widget-contracts';
import type { PortalWidgetStorageNativePlugin } from '../types/portal-widget-storage.types';

const WidgetSecureStorage = registerPlugin<PortalWidgetStorageNativePlugin>(
   'WidgetSecureStorage'
);

@Injectable({ providedIn: 'root' })
export class PortalWidgetStorageNativeAdapter {
   isAvailable(): boolean {
      return (
         Capacitor.isNativePlatform() &&
         Capacitor.isPluginAvailable('WidgetSecureStorage')
      );
   }

   get(scope: string, key: string): Promise<WidgetStorageValueResponse> {
      return WidgetSecureStorage.get({ scope, key });
   }

   set(
      scope: string,
      key: string,
      value: string
   ): Promise<WidgetStorageMutationResponse> {
      return WidgetSecureStorage.set({ scope, key, value });
   }

   remove(scope: string, key: string): Promise<WidgetStorageMutationResponse> {
      return WidgetSecureStorage.remove({ scope, key });
   }
}
