export type ToastPosition =
   | 'top-start'
   | 'top-center'
   | 'top-end'
   | 'bottom-start'
   | 'bottom-center'
   | 'bottom-end';

export interface ToastConfig {
   position: ToastPosition;
}
