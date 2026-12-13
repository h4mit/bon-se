import { DOCUMENT } from '@angular/common';
import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   signal
} from '@angular/core';
import { LocalizationService } from '@bon3/core';
import { examples } from './widget-examples.data';

@Component({
   selector: 'mcp-widget-examples',
   templateUrl: './widget-examples.html',
   styleUrl: './widget-examples.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class WidgetExamples {
   private readonly doc = inject(DOCUMENT);
   protected readonly i18n = inject(LocalizationService);
   protected readonly options = examples;
   private readonly choice = signal(examples[0]);
   protected readonly current = this.choice.asReadonly();
   private readonly message = signal('');
   protected readonly copyMessage = this.message.asReadonly();

   protected readonly tokens = computed(() =>
      this.current()
         .code.split(
            /('[^'\n]*'|\b(?:const|class|extends|async|function|await|return|if|new)\b)/g
         )
         .map((text, index) => ({
            text,
            kind:
               index % 2 === 0 ? '' : text.startsWith("'") ? 'quoted' : 'syntax'
         }))
   );

   select(example: (typeof examples)[number]): void {
      this.choice.set(example);
      this.message.set('');
   }

   async copy(block: HTMLElement): Promise<void> {
      const example = this.current();
      try {
         const clipboard = this.doc.defaultView?.navigator.clipboard;
         if (!clipboard) throw new Error();
         await clipboard.writeText(example.code);
         if (this.current() === example)
            this.message.set('control.docs.copied');
      } catch {
         if (this.current() === example) {
            const selection = this.doc.getSelection();
            const range = this.doc.createRange();
            range.selectNodeContents(block);
            selection?.removeAllRanges();
            selection?.addRange(range);
            this.message.set('control.docs.copy_failed');
         }
      }
   }
}
