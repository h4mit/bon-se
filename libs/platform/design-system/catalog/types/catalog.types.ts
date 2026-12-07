import type { TemplateResult } from 'lit';
import type { catalog } from '../catalog-data';

export type ComponentKey = keyof typeof catalog;

export interface PlaygroundContext {
   tr(en: string, fa: string): string;
   localized(pair: readonly [string, string]): string;
   title(id: string): string;
   update(): void;
   codePanel(source: string, label: string): TemplateResult;
   pageIntro(id: string, description: string, group: string): TemplateResult;
}

export interface PreviewState {
   rtl: boolean;
   variant: string;
   disabled: boolean;
   acknowledged: boolean;
   navSelected: number;
   invalidField: boolean;
   exampleKind: 'app' | 'widget';
}
