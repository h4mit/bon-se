export interface ReferenceWindow extends Window {
   Redoc?: {
      init(
         specUrl: string,
         options: object,
         host: HTMLElement,
         complete: (error?: Error) => void
      ): void;
   };
}
