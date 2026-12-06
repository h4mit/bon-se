import { InjectionToken, Provider } from '@angular/core';
import { LayoutPlugin } from '../types/layout.types';

export const LAYOUT_PLUGINS = new InjectionToken<LayoutPlugin[]>(
   'LAYOUT_PLUGINS'
);

export function provideLayoutPlugin(plugin: LayoutPlugin): Provider {
   return { provide: LAYOUT_PLUGINS, useValue: plugin, multi: true };
}
