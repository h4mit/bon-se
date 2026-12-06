import { TestBed } from '@angular/core/testing';
import type {
   WidgetConfig,
   WidgetContext,
   WidgetHostEvent
} from '@metabase-workspace/meta/widget-contracts';
import { WidgetLoaderService } from '../loader/services/widget-loader.service';
import { WidgetHostComponent } from './widget-host.component';

describe('WidgetHostComponent', () => {
   const loader = {
      resolve: vi.fn(),
      acquireStyles: vi.fn(() => () => undefined)
   };

   beforeEach(() => {
      loader.resolve.mockReset();
      TestBed.configureTestingModule({
         providers: [{ provide: WidgetLoaderService, useValue: loader }]
      });
   });

   it('mounts a resolved custom element and forwards its events', async () => {
      const elementTag = 'test-widget-host-success';
      if (!customElements.get(elementTag)) {
         customElements.define(elementTag, class extends HTMLElement {});
      }
      loader.resolve.mockResolvedValue({
         success: true,
         registration: { widgetId: 'success-widget', elementTag }
      });
      const fixture = TestBed.createComponent(WidgetHostComponent);
      const events: WidgetHostEvent[] = [];
      fixture.componentInstance.widgetEvent.subscribe(event =>
         events.push(event)
      );

      fixture.componentRef.setInput('widgetId', 'success-widget');
      await fixture.whenStable();

      const element = fixture.nativeElement.querySelector(elementTag);
      expect(element).toBeInstanceOf(HTMLElement);
      expect(fixture.componentInstance.loadState()).toBe('loaded');
      expect(events).toContainEqual({
         type: 'ready',
         widgetId: 'success-widget'
      });

      const detail: WidgetHostEvent = {
         type: 'navigate',
         widgetId: 'success-widget',
         route: '/details'
      };
      element.dispatchEvent(
         new CustomEvent('widget-event', { detail, bubbles: true })
      );
      expect(events).toContainEqual(detail);
   });

   it('updates widget properties without remounting the element', async () => {
      const elementTag = 'test-widget-host-properties';
      if (!customElements.get(elementTag)) {
         customElements.define(elementTag, class extends HTMLElement {});
      }
      loader.resolve.mockResolvedValue({
         success: true,
         registration: { widgetId: 'properties-widget', elementTag }
      });
      const fixture = TestBed.createComponent(WidgetHostComponent);
      fixture.componentRef.setInput('widgetId', 'properties-widget');
      await fixture.whenStable();
      const firstElement = fixture.nativeElement.querySelector(elementTag);

      const context: WidgetContext = {
         locale: 'fa',
         dir: 'rtl',
         portalName: 'metabank',
         channel: 'web'
      };
      const config: WidgetConfig = { mode: 'compact' };
      fixture.componentRef.setInput('context', context);
      fixture.componentRef.setInput('config', config);
      await fixture.whenStable();

      const currentElement = fixture.nativeElement.querySelector(elementTag);
      expect(currentElement).toBe(firstElement);
      expect(currentElement.widgetContext).toEqual(context);
      expect(currentElement.widgetConfig).toEqual(config);
   });

   it('renders a loader failure without mounting an element', async () => {
      loader.resolve.mockResolvedValue({
         success: false,
         error: 'runtime conflict'
      });
      const fixture = TestBed.createComponent(WidgetHostComponent);
      const events: WidgetHostEvent[] = [];
      fixture.componentInstance.widgetEvent.subscribe(event =>
         events.push(event)
      );

      fixture.componentRef.setInput('widgetId', 'failed-widget');
      await fixture.whenStable();

      expect(fixture.componentInstance.loadState()).toBe('error');
      expect(fixture.componentInstance.errorMessage()).toBe('runtime conflict');
      expect(
         fixture.nativeElement.querySelector('.widget-host-error')
      ).toBeInstanceOf(HTMLElement);
      expect(
         fixture.nativeElement.querySelector('.widget-host-container')
            .childElementCount
      ).toBe(0);
      expect(events).toContainEqual({
         type: 'error',
         widgetId: 'failed-widget',
         message: 'runtime conflict'
      });
   });
});
