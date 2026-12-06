declare module '*.css';
declare module '*.scss';

interface Window {
   Bon3WidgetRuntime: {
      version: string;
      ensureComponents(tags: readonly string[]): Promise<void>;
      registerWidget(
         widgetId: string,
         tag: string,
         component: import('@angular/core').Type<unknown>,
         config: import('@angular/core').ApplicationConfig,
         tags: readonly string[]
      ): Promise<void>;
   };
}

interface ImportMetaHot {
   dispose(callback: () => void): void;
}

interface ImportMetaEnv {
   readonly DEV: boolean;
   readonly PROD: boolean;
   readonly VITE_DEV_BEARER_TOKEN?: string;
   readonly VITE_WIDGET_RUNTIME_URL?: string;
   readonly VITE_PREVIEW_PORTAL_NAME?: string;
}

interface ImportMeta {
   readonly hot?: ImportMetaHot;
   readonly env: ImportMetaEnv;
}
