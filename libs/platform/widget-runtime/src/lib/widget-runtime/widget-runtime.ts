import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
   selector: 'lib-widget-runtime',
   imports: [],
   templateUrl: './widget-runtime.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './widget-runtime.scss'
})
export class WidgetRuntime {}
