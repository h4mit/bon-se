declare module '*.css';
declare module '*.scss';
declare module '@teyf/design-system/styles/theme.css';
declare module '@teyf/design-system/styles/font.css';

interface Window {
   MetaBaseWidgetRuntime: {
      whenTeyfReady(): Promise<void>;
      registerWidget(
         widgetId: string,
         tag: string,
         component: import('@angular/core').Type<unknown>,
         config: import('@angular/core').ApplicationConfig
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
}

interface ImportMeta {
   readonly hot?: ImportMetaHot;
   readonly env: ImportMetaEnv;
}
