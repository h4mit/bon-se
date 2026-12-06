

export interface WidgetGeneratorSchema {
   name: string;
   feature: string;
   sectionId?: string;
   slotId?: string;
   layoutDirection?: 'vertical' | 'horizontal';
   skipExport?: boolean;
   /**
    * @deprecated Layout binding now belongs to the control/page schema, not to
    * the widget source generator. Kept only so older command invocations do not
    * fail when they pass the flag.
    */
   skipRegister?: boolean;
}
