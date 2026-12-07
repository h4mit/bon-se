import {
   ChangeDetectionStrategy,
   Component,
   computed,
   ElementRef,
   inject,
   LOCALE_ID,
   signal,
   viewChild
} from '@angular/core';
import { LocalizationService } from '@bon3/core';
import { ControlAuthService } from '../../../auth/services/control-auth.service';
import { ShellIcon } from '../shell-icon/shell-icon';

@Component({
   selector: 'mcp-control-profile',
   imports: [ShellIcon],
   templateUrl: './control-profile.html',
   styleUrl: './control-profile.scss',
   changeDetection: ChangeDetectionStrategy.OnPush,
   host: {
      '(document:click)': 'closeOutside($event.target)',
      '(focusout)': 'closeOutside($event.relatedTarget)',
      '(keydown.escape)': 'closeWithKeyboard()'
   }
})
export class ControlProfile {
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
   private readonly trigger =
      viewChild.required<ElementRef<HTMLButtonElement>>('profileButton');
   private readonly formatter = new Intl.NumberFormat(inject(LOCALE_ID));
   protected readonly open = signal(false);
   protected readonly busy = signal(false);
   protected readonly phone = computed(
      () => this.auth.profile()?.phone || this.text('control.user.unknown')
   );
   protected readonly permissionCount = computed(() =>
      this.formatter.format(this.auth.profile()?.permissions.length ?? 0)
   );
   protected readonly roles = computed(() => {
      const roles = this.auth.profile()?.roles ?? [];
      return roles.map(role => {
         const key = `admin.login.role.${role}`;
         const translated = this.text(key);
         return translated === key ? role : translated;
      });
   });

   protected text(key: string): string {
      return this.i18n.t(key);
   }

   protected toggle(): void {
      this.open.update(open => !open);
   }

   protected closeOutside(target: EventTarget | null): void {
      if (
         this.open() &&
         target instanceof Node &&
         !this.element.nativeElement.contains(target)
      ) {
         this.open.set(false);
      }
   }

   protected closeWithKeyboard(): void {
      if (this.open()) {
         this.open.set(false);
         this.trigger().nativeElement.focus();
      }
   }

   protected async logout(): Promise<void> {
      this.busy.set(true);
      try {
         await this.auth.logout();
      } finally {
         this.busy.set(false);
      }
   }
}
