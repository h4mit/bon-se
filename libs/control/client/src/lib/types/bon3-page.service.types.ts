export interface ApiEnvelope<T> {
   data: T;
}

export interface Bon3PageNode {
   type:
      | 'hero'
      | 'actions'
      | 'widgets'
      | 'slot'
      | 'service'
      | 'service-categories'
      | 'category';
   sectionId?: string;
   direction?: 'horizontal' | 'vertical';
   titleKey?: string;
   descriptionKey?: string;
   eyebrowKey?: string;
   metricKey?: string;
   slotId?: string;
   widgetId?: string;
   widgetVersion?: string;
   widgetBuildUrl?: string;
   widgetElementTag?: string;
   widgetIntegrity?: string;
   widgetConfig?: Record<string, unknown>;
   /** The viewer lacks this slot's widget permissions; no widget is sent. */
   access?: 'forbidden';
   serviceKey?: string;
   categoryKey?: string;
   kycVisibility?: 'all' | 'registered' | 'verified';
   /** @deprecated Persisted legacy layouts may still return this field. */
   allowWithoutKyc?: boolean;
   icon?: string;
   items?: Bon3PageNode[];
}

export type Bon3PageActionBarBadge =
   | { source: 'intent'; key: string; style: 'count' | 'dot' }
   | {
        source: 'service';
        serviceKey: string;
        path: string;
        field: string;
        style: 'count' | 'dot';
        refreshSeconds?: number;
     };

export interface Bon3PageActionBarAction {
   iconUrl?: string;
   iconType?: 'static' | 'lottie';
   pageName?: string;
   badge?: Bon3PageActionBarBadge;
}

export interface Bon3PageActionBarLogo {
   url: string;
   type: 'static' | 'lottie';
   pageName?: string;
   replayIntervalSeconds?: number;
   speed?: number;
}

export interface Bon3PageActionBar {
   logo?: Bon3PageActionBarLogo;
   left?: Bon3PageActionBarAction;
   right?: Bon3PageActionBarAction;
   title?: string;
   fixed?: boolean;
   backgroundColor?: string;
}

export interface Bon3PageSchema {
   layout?: string;
   sections: Bon3PageNode[];
   backgroundImage?: string;
   backgroundColor?: string;
   fullBleed?: boolean;
   padding?: string;
   actionBar?: Bon3PageActionBar | null;
}

export interface RenderedBon3Page {
   pageName: string;
   schema: Bon3PageSchema;
   version: number;
   status: 'draft' | 'published' | 'inactive';
   kyc: {
      enabled: boolean;
      verified: boolean;
      level: 'registered' | 'verified' | null;
   };
}

/** A fetched page waiting to be handed to the next request for it. */
export interface PageHandoff {
   key: string;
   page: RenderedBon3Page;
   expiresAt: number;
}
