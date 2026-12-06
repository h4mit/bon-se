import '@angular/compiler';
import {
   type EnvironmentInjector,
   provideZonelessChangeDetection,
   runInInjectionContext
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import {
   HttpContext,
   HttpErrorResponse,
   HttpRequest,
   HttpResponse
} from '@angular/common/http';
import { firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
   WIDGET_SKIP_ERROR_TOAST,
   widgetApiErrorInterceptor
} from './widget-api-error.interceptor';
import { WidgetErrorFeedbackService } from './widget-error-feedback.service';

async function testInjector(): Promise<EnvironmentInjector> {
   const app = await createApplication({
      providers: [provideZonelessChangeDetection()]
   });
   return app.injector;
}

describe('widgetApiErrorInterceptor', () => {
   let injector: EnvironmentInjector;
   const request = new HttpRequest('GET', '/api/example');

   beforeEach(async () => {
      injector = await testInjector();
      document.documentElement.lang = 'en';
   });

   it('propagates a successful response unchanged', async () => {
      const event = new HttpResponse({ status: 200 });
      const result = await runInInjectionContext(injector, () =>
         firstValueFrom(widgetApiErrorInterceptor(request, () => of(event)))
      );
      expect(result).toBe(event);
   });

   it.each([
      [
         {
            success: false,
            message: { fa: 'نشست منقضی شده', en: 'Session expired' }
         },
         401,
         'en',
         'Session expired'
      ],
      [
         { success: false, message: { fa: 'مجاز نیست', en: 'Forbidden' } },
         403,
         'fa',
         'مجاز نیست'
      ]
   ])(
      'renders the documented ApiErrorResponse message on the widget itself',
      async (body, status, locale, message) => {
         document.documentElement.lang = locale;
         const error = new HttpErrorResponse({ status, error: body });
         await expect(
            runInInjectionContext(injector, () =>
               firstValueFrom(
                  widgetApiErrorInterceptor(request, () =>
                     throwError(() => error)
                  )
               )
            )
         ).rejects.toBe(error);
         expect(injector.get(WidgetErrorFeedbackService).message()).toBe(
            message
         );
      }
   );

   it('shows a network-failure message for status 0', async () => {
      const error = new HttpErrorResponse({ status: 0 });
      await expect(
         runInInjectionContext(injector, () =>
            firstValueFrom(
               widgetApiErrorInterceptor(request, () => throwError(() => error))
            )
         )
      ).rejects.toBe(error);
      expect(injector.get(WidgetErrorFeedbackService).message()).toBe(
         'Could not connect to the service. Check your network connection.'
      );
   });

   it.each([
      [
         {
            inputArguments: null,
            response: null,
            responseCode: 12,
            errorDetail: {
               message: 'کارت معتبر نیست.',
               stackTrace: null,
               code: null,
               exceptionCode: 'CARD_INVALID'
            }
         },
         'کارت معتبر نیست.'
      ],
      [
         {
            requestId: 'upstream-request-2',
            data: null,
            error: 'invalid credentials',
            success: false,
            code: 1042
         },
         'invalid credentials'
      ]
   ])(
      'reads a raw upstream error hit directly (bypassing Control) as an HttpErrorResponse',
      async (body, message) => {
         const error = new HttpErrorResponse({ status: 500, error: body });
         await expect(
            runInInjectionContext(injector, () =>
               firstValueFrom(
                  widgetApiErrorInterceptor(request, () =>
                     throwError(() => error)
                  )
               )
            )
         ).rejects.toBe(error);
         expect(injector.get(WidgetErrorFeedbackService).message()).toBe(
            message
         );
      }
   );

   it.each([
      [
         {
            inputArguments: null,
            response: null,
            responseCode: 1,
            errorDetail: { message: 'Legacy failure', stackTrace: null }
         },
         'Legacy failure'
      ],
      [{ success: false, error: 'Rejected' }, 'Rejected']
   ])(
      'converts a raw business failure carried by HTTP 200 (direct-hit dev) into an error',
      async (body, message) => {
         const event = new HttpResponse({ status: 200, body });
         const result = runInInjectionContext(injector, () =>
            firstValueFrom(widgetApiErrorInterceptor(request, () => of(event)))
         );
         await expect(result).rejects.toMatchObject({
            status: 422,
            error: body
         });
         expect(injector.get(WidgetErrorFeedbackService).message()).toBe(
            message
         );
      }
   );

   it.each([{ success: true, data: [] }, { responseCode: 0 }, []])(
      'leaves a raw success body unchanged',
      async body => {
         const event = new HttpResponse({ status: 200, body });
         const result = await runInInjectionContext(injector, () =>
            firstValueFrom(widgetApiErrorInterceptor(request, () => of(event)))
         );
         expect(result).toBe(event);
         expect(injector.get(WidgetErrorFeedbackService).message()).toBeNull();
      }
   );

   it('does not guess a message for an undocumented error body', async () => {
      const error = new HttpErrorResponse({
         status: 500,
         error: { unexpected: 'shape' }
      });
      await expect(
         runInInjectionContext(injector, () =>
            firstValueFrom(
               widgetApiErrorInterceptor(request, () => throwError(() => error))
            )
         )
      ).rejects.toBe(error);
      expect(injector.get(WidgetErrorFeedbackService).message()).toBeNull();
   });

   it('skips presentation but still propagates errors for inline forms', async () => {
      const error = new HttpErrorResponse({
         status: 400,
         error: { success: false, message: { fa: 'خطا', en: 'Error' } }
      });
      const silent = request.clone({
         context: new HttpContext().set(WIDGET_SKIP_ERROR_TOAST, true)
      });
      await expect(
         runInInjectionContext(injector, () =>
            firstValueFrom(
               widgetApiErrorInterceptor(silent, () => throwError(() => error))
            )
         )
      ).rejects.toBe(error);
      expect(injector.get(WidgetErrorFeedbackService).message()).toBeNull();
   });
});
