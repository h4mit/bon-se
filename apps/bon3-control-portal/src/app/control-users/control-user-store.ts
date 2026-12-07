import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import {
   AdminControlService,
   type AssignableControlUserRole,
   type ControlUserItem
} from '@bon3/control-client';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class ControlUserStore {
   private readonly api = inject(AdminControlService);
   readonly users = signal<ControlUserItem[]>([]);
   readonly loading = signal(false);
   readonly saving = signal(false);
   readonly busyUserId = signal<string | null>(null);
   readonly errorKey = signal<string | null>(null);
   readonly successKey = signal<string | null>(null);

   async load(): Promise<void> {
      this.loading.set(true);
      this.errorKey.set(null);
      try {
         this.users.set(await firstValueFrom(this.api.listControlUsers()));
      } catch {
         this.errorKey.set('control.users.load_error');
      } finally {
         this.loading.set(false);
      }
   }

   create(payload: {
      phone: string;
      password: string;
      role: AssignableControlUserRole;
   }): Promise<boolean> {
      return this.mutate('control.users.create_success', null, async () => {
         const created = await firstValueFrom(
            this.api.createControlUser(payload)
         );
         this.users.update(items => [...items, created]);
      });
   }

   resetPassword(user: ControlUserItem, password: string): Promise<boolean> {
      return this.mutate(
         'control.users.password_reset_success',
         user.id,
         async () => {
            await firstValueFrom(
               this.api.resetControlUserPassword(user.id, password)
            );
            this.users.update(items =>
               items.map(item =>
                  item.id === user.id
                     ? { ...item, mustChangePassword: true }
                     : item
               )
            );
         }
      );
   }

   async update(
      user: ControlUserItem,
      payload: { role?: AssignableControlUserRole; active?: boolean }
   ): Promise<void> {
      await this.mutate('control.users.update_success', user.id, async () => {
         const updated = await firstValueFrom(
            this.api.updateControlUser(user.id, payload)
         );
         this.users.update(items =>
            items.map(item => (item.id === updated.id ? updated : item))
         );
      });
   }

   private async mutate(
      success: string,
      userId: string | null,
      operation: () => Promise<void>
   ): Promise<boolean> {
      this.saving.set(true);
      if (userId) this.busyUserId.set(userId);
      this.errorKey.set(null);
      this.successKey.set(null);
      try {
         await operation();
         this.successKey.set(success);
         return true;
      } catch (error) {
         this.errorKey.set(this.resolveErrorKey(error));
         return false;
      } finally {
         this.saving.set(false);
         if (this.busyUserId() === userId) this.busyUserId.set(null);
      }
   }

   private resolveErrorKey(error: unknown): string {
      if (!(error instanceof HttpErrorResponse))
         return 'control.users.save_error';
      const payload = error.error as
         { code?: string; error?: { code?: string } } | undefined;
      const code = payload?.code ?? payload?.error?.code;
      if (code === 'control_user_exists') return 'control.users.exists';
      if (error.status === 403) return 'control.users.forbidden';
      return 'control.users.save_error';
   }
}
