import type { MultiSelectOption } from '../../types/multi-select.types';
import {
   CdkConnectedOverlay,
   CdkOverlayOrigin,
   type ConnectedPosition
} from '@angular/cdk/overlay';
import {
   ChangeDetectionStrategy,
   Component,
   computed,
   forwardRef,
   input,
   signal
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let nextId = 0;

/**
 * Searchable multi-select dropdown bound to a `string[]` form control.
 * Selected values that are not among the options (e.g. a key that was
 * removed) stay visible as chips so they are not dropped silently.
 */
@Component({
   selector: 'mcp-multi-select',
   imports: [CdkOverlayOrigin, CdkConnectedOverlay],
   templateUrl: './multi-select.html',
   styleUrl: './multi-select.scss',
   changeDetection: ChangeDetectionStrategy.OnPush,
   providers: [
      {
         provide: NG_VALUE_ACCESSOR,
         useExisting: forwardRef(() => MultiSelect),
         multi: true
      }
   ]
})
export class MultiSelect implements ControlValueAccessor {
   readonly options = input.required<MultiSelectOption[]>();
   readonly label = input.required<string>();
   readonly placeholder = input('');
   readonly searchPlaceholder = input('');
   readonly emptyText = input('');
   readonly unknownHint = input('');
   readonly loading = input(false);

   readonly id = `mcp-multi-select-${nextId++}`;
   readonly open = signal(false);
   readonly query = signal('');
   readonly selected = signal<string[]>([]);
   readonly disabled = signal(false);
   readonly panelWidth = signal<number | null>(null);
   readonly positions: ConnectedPosition[] = [
      {
         originX: 'start',
         originY: 'bottom',
         overlayX: 'start',
         overlayY: 'top'
      },
      {
         originX: 'start',
         originY: 'top',
         overlayX: 'start',
         overlayY: 'bottom'
      }
   ];

   readonly chips = computed(() => {
      const byValue = new Map(
         this.options().map(option => [option.value, option])
      );
      return this.selected().map(value => ({
         value,
         label: byValue.get(value)?.label ?? value,
         unknown: !byValue.has(value)
      }));
   });

   readonly visibleOptions = computed(() => {
      const q = this.query().trim().toLowerCase();
      if (!q) return this.options();
      return this.options().filter(option =>
         `${option.label} ${option.value} ${option.hint ?? ''}`
            .toLowerCase()
            .includes(q)
      );
   });

   private onChange: (value: string[]) => void = () => undefined;
   private onTouched: () => void = () => undefined;

   writeValue(value: string[] | null): void {
      this.selected.set(Array.isArray(value) ? [...value] : []);
   }

   registerOnChange(fn: (value: string[]) => void): void {
      this.onChange = fn;
   }

   registerOnTouched(fn: () => void): void {
      this.onTouched = fn;
   }

   setDisabledState(disabled: boolean): void {
      this.disabled.set(disabled);
      if (disabled) this.open.set(false);
   }

   isSelected(value: string): boolean {
      return this.selected().includes(value);
   }

   toggleOpen(trigger: HTMLElement): void {
      if (!this.disabled()) {
         if (this.open()) {
            this.close();
         } else {
            this.panelWidth.set(trigger.getBoundingClientRect().width);
            this.open.set(true);
         }
      }
   }

   close(): void {
      this.open.set(false);
      this.query.set('');
      this.onTouched();
   }

   toggle(value: string, checked: boolean): void {
      const current = this.selected();
      this.update(
         checked
            ? current.includes(value)
               ? current
               : [...current, value]
            : current.filter(item => item !== value)
      );
   }

   remove(value: string, event: Event): void {
      event.stopPropagation();
      if (!this.disabled()) {
         this.update(this.selected().filter(item => item !== value));
      }
   }

   private update(next: string[]): void {
      this.selected.set(next);
      this.onChange(next);
   }
}
