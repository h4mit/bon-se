export interface ApiEnvelope<T> {
   data: T;
}

export interface MetabasePageNode {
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
   items?: MetabasePageNode[];
}

export type MetabasePageActionBarBadge =
   | { source: 'intent'; key: string; style: 'count' | 'dot' }
   | {
        source: 'service';
        serviceKey: string;
        path: string;
        field: string;
        style: 'count' | 'dot';
        refreshSeconds?: number;
     };

export interface MetabasePageActionBarAction {
   iconUrl?: string;
   iconType?: 'static' | 'lottie';
   pageName?: string;
   badge?: MetabasePageActionBarBadge;
}

export interface MetabasePageActionBarLogo {
   url: string;
   type: 'static' | 'lottie';
   pageName?: string;
   replayIntervalSeconds?: number;
   speed?: number;
}

export interface MetabasePageActionBar {
   logo?: MetabasePageActionBarLogo;
   left?: MetabasePageActionBarAction;
   right?: MetabasePageActionBarAction;
   title?: string;
   fixed?: boolean;
   backgroundColor?: string;
}

export interface MetabasePageSchema {
   layout?: string;
   sections: MetabasePageNode[];
   backgroundImage?: string;
   backgroundColor?: string;
   fullBleed?: boolean;
   padding?: string;
   actionBar?: MetabasePageActionBar | null;
}

export interface RenderedMetabasePage {
   pageName: string;
   schema: MetabasePageSchema;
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
   page: RenderedMetabasePage;
   expiresAt: number;
}
