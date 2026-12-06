import {
   HttpClient,
   HttpContext,
   HttpErrorResponse
} from '@angular/common/http';
import {
   ChangeDetectionStrategy,
   Component,
   computed,
   DestroyRef,
   ElementRef,
   inject,
   signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Bon3Button } from '../../design-elements';
import {
   WIDGET_SKIP_ERROR_TOAST,
   widgetErrorMessage
} from '../../widget-api-error.interceptor';
import { WidgetComponent } from '../../widget.component';
import {
   WIDGET_AUTH_SESSION_ACTIONS,
   type WidgetAuthSessionResponse,
   type WidgetNavigateEvent
} from '../../widget-contract';
import { authForms, initialAuthScreen, validNationalCode } from './auth-form';
import { authText } from './auth-text';
import type { AuthScreen } from './types/auth-form.types';

@Component({
   selector: 'b3w-auth',
   changeDetection: ChangeDetectionStrategy.OnPush,
   imports: [RouterLink, Bon3Button],
   templateUrl: './auth.component.html',
   styleUrl: './auth.component.scss'
})
export class AuthComponent {
   private readonly root = inject(WidgetComponent);
   private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
   private readonly http = inject(HttpClient);
   private readonly router = inject(Router);
   private readonly destroyRef = inject(DestroyRef);
   protected readonly text = authText;
   private readonly currentScreen = signal<AuthScreen>(
      initialAuthScreen(inject(ActivatedRoute).snapshot.routeConfig?.path)
   );
   protected readonly screen = this.currentScreen.asReadonly();
   protected readonly form = computed(() => authForms[this.screen()]);
   private readonly pending = signal(false);
   protected readonly busy = this.pending.asReadonly();
   private readonly errorState = signal('');
   protected readonly error = this.errorState.asReadonly();
   private readonly noticeState = signal('');
   protected readonly notice = this.noticeState.asReadonly();

   protected enabled(key: string): boolean {
      const settings: unknown = this.root.widgetConfig()?.presentation;
      return (
         typeof settings !== 'object' ||
         settings === null ||
         Reflect.get(settings, key) !== false
      );
   }

   protected async submit(
      event: SubmitEvent,
      form: HTMLFormElement
   ): Promise<void> {
      event.preventDefault();
      if (form.reportValidity()) {
         const fields = new FormData(form);
         const values = Object.fromEntries(
            this.form().fields.map(({ name }) => {
               const value = fields.get(name);
               return [name, typeof value === 'string' ? value : ''];
            })
         );
         if (
            values.passwordConfirmation &&
            values.password !== values.passwordConfirmation
         ) {
            this.errorState.set(this.text.mismatch);
         } else if (
            values.nationalCode &&
            !validNationalCode(values.nationalCode)
         ) {
            this.errorState.set(this.text.invalidNationalCode);
         } else {
            await this.run(() => this.advance(values));
         }
      }
   }

   private async advance(values: Record<string, string>): Promise<void> {
      switch (this.screen()) {
         case 'login':
            await this.post('start', values);
            await this.router.navigateByUrl('/otp');
            break;
         case 'otp': {
            const result = await this.post('verify-otp', values);
            if (result?.passwordChangeRequired) {
               this.currentScreen.set('firstPassword');
            } else {
               this.currentScreen.set('session');
               await this.enterPortal();
            }
            break;
         }
         case 'register':
            await this.post('register', values);
            this.currentScreen.set('registrationOtp');
            break;
         case 'registrationOtp':
            await this.post('register/verify', values);
            await this.router.navigateByUrl('/login');
            break;
         case 'forgot-password':
            await this.post('password-reset/start', values);
            this.currentScreen.set('resetOtp');
            break;
         case 'resetOtp':
            await this.post('password-reset/verify', values);
            this.currentScreen.set('resetPassword');
            break;
         case 'resetPassword':
            await this.post('password-reset/complete', {
               password: values.password
            });
            await this.router.navigateByUrl('/login');
            break;
         case 'firstPassword':
            await this.post('first-password', values);
            await this.router.navigateByUrl('/login');
            break;
         case 'session':
            await this.enterPortal();
            break;
      }
   }

   protected async resend(): Promise<void> {
      const paths = {
         otp: 'resend-otp',
         registrationOtp: 'register/resend',
         resetOtp: 'password-reset/resend'
      };
      const screen = this.screen();
      if (
         screen === 'otp' ||
         screen === 'registrationOtp' ||
         screen === 'resetOtp'
      ) {
         await this.run(async () => {
            await this.post(paths[screen], {});
            this.noticeState.set(this.text.sent);
         });
      }
   }

   protected async rotate(): Promise<void> {
      await this.run(async () => {
         const result = await this.sessionAction(
            WIDGET_AUTH_SESSION_ACTIONS.rotate
         );
         if (!result?.token) throw new Error('session_unavailable');
         this.noticeState.set(this.text.rotated);
      });
   }

   protected async signOut(): Promise<void> {
      await this.run(async () => {
         const result = await this.sessionAction(
            WIDGET_AUTH_SESSION_ACTIONS.signOut
         );
         if (result?.token !== null) throw new Error('sign_out_unconfirmed');
         await this.router.navigateByUrl('/login');
      });
   }

   private async enterPortal(): Promise<void> {
      const result = await this.sessionAction(
         WIDGET_AUTH_SESSION_ACTIONS.current
      );
      if (!result?.token) throw new Error('session_unavailable');
      if (!this.destroyRef.destroyed) {
         this.currentScreen.set('signedIn');
         this.element.nativeElement.dispatchEvent(
            new CustomEvent<WidgetNavigateEvent>('widget-event', {
               bubbles: true,
               composed: true,
               detail: { type: 'navigate', route: 'dashboard' }
            })
         );
      }
   }

   private async sessionAction(action: string) {
      const host = this.root.widgetHost();
      if (!host) throw new Error('session_host_unavailable');
      const [result] = await host.execute<WidgetAuthSessionResponse>({
         action
      });
      return result;
   }

   private async post(path: string, body: Record<string, string | undefined>) {
      const portal = this.root.widgetContext()?.portalName;
      if (!portal) throw new Error('portal_context_missing');
      const result = await firstValueFrom(
         this.http
            .post<{ data?: { passwordChangeRequired?: boolean } }>(
               `/api/auth/portal/${path}`,
               body,
               {
                  headers: { 'X-Bon3-Portal': portal },
                  withCredentials: true,
                  context: new HttpContext().set(WIDGET_SKIP_ERROR_TOAST, true)
               }
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
      );
      return result.data;
   }

   private async run(task: () => Promise<void>): Promise<void> {
      if (!this.pending()) {
         this.pending.set(true);
         this.errorState.set('');
         this.noticeState.set('');
         try {
            await task();
         } catch (error) {
            if (!this.destroyRef.destroyed) {
               const message =
                  error instanceof HttpErrorResponse
                     ? widgetErrorMessage(
                          error,
                          this.root.widgetContext()?.locale ?? 'fa'
                       )
                     : null;
               this.errorState.set(message ?? this.text.error);
            }
         } finally {
            this.pending.set(false);
         }
      }
   }
}
