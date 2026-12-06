import { Directive, HostBinding, HostListener, signal } from '@angular/core';

const DESKTOP_MIN_WIDTH = 1024;

@Directive({
   selector: '[mcpDesktopLock]',
   exportAs: 'mcpDesktopLock'
})
export class DesktopLockDirective {
   readonly blocked = signal(false);

   @HostBinding('class.mcp-mobile-locked')
   get isMobileLocked(): boolean {
      return this.blocked();
   }

   constructor() {
      this.sync();
   }

   @HostListener('window:resize')
   onResize(): void {
      this.sync();
   }

   private sync(): void {
      if (typeof window === 'undefined') {
         this.blocked.set(false);
      } else {
         this.blocked.set(window.innerWidth < DESKTOP_MIN_WIDTH);
      }
   }
}
