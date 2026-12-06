import {
   afterNextRender,
   Component,
   inject,
   OnDestroy,
   ChangeDetectionStrategy
} from '@angular/core';
import { DOCUMENT } from '@angular/common';

declare global {
   interface Window {
      Redoc?: {
         init(specUrl: string, options: object, element: HTMLElement): void;
      };
   }
}

@Component({
   selector: 'mcp-widget-docs',
   templateUrl: './widget-docs.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './widget-docs.scss'
})
export class WidgetDocs implements OnDestroy {
   private readonly doc = inject(DOCUMENT);
   private script: HTMLScriptElement | null = null;

   constructor() {
      afterNextRender(() => this.boot());
   }

   private boot(): void {
      if (window.Redoc) {
         this.init();
      } else {
         const s = this.doc.createElement('script');
         s.src = '/vendor/redoc/redoc.standalone.js';
         s.onload = () => this.init();
         this.script = s;
         this.doc.head.appendChild(s);
      }
   }

   private init(): void {
      const el = this.doc.getElementById('widget-redoc');
      if (el && window.Redoc) {
         window.Redoc.init(
            '/widget-api.json',
            {
               theme: {
                  colors: { primary: { main: '#2f4264' } },
                  typography: { fontFamily: 'inherit', fontSize: '14px' },
                  sidebar: { backgroundColor: '#f3f6fb', width: '260px' },
                  rightPanel: { backgroundColor: '#0f1c34' }
               },
               hideDownloadButton: false,
               noAutoAuth: true,
               scrollYOffset: 0
            },
            el
         );
      }
   }

   ngOnDestroy(): void {
      this.script?.remove();
   }
}
