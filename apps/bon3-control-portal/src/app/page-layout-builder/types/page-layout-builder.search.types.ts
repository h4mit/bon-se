export interface SearchableWidget {
   widgetId: string;
   displayName?: string;
}

export interface SearchableCategory {
   key?: string;
   labelFa?: string;
   labelEn?: string;
}

export interface AssignedWidget {
   sectionId: string;
   slotId: string;
   widgetId: string;
   label: string;
}
