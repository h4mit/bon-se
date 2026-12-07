import {
   ChangeDetectionStrategy,
   Component,
   computed,
   input
} from '@angular/core';

import type { ShellIconName } from '../../types/control-shell.types';
import { shellIconPaths } from '../../shell-icon-paths';

@Component({
   selector: 'mcp-shell-icon',
   templateUrl: './shell-icon.html',
   styleUrl: './shell-icon.scss',
   changeDetection: ChangeDetectionStrategy.OnPush,
   host: { 'aria-hidden': 'true' }
})
export class ShellIcon {
   readonly name = input.required<ShellIconName>();
   protected readonly path = computed(() => shellIconPaths[this.name()]);
}
