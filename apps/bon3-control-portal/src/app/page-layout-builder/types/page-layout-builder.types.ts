import type {
   ActionBarBadge,
   PortalIconType,
   PortalKycVisibility,
   PageDraftSnapshot
} from '@bon3/control-contracts';

export type PageKycVisibility = PortalKycVisibility;

export interface PageSlot {
   type: 'slot';
   slotId: string;
   widgetId?: string;
   kycVisibility?: PageKycVisibility;
   /** Keycloak `widget:<resource>:<scope>` keys the viewer must all hold. */
   requiredPermissions?: string[];
   /** @deprecated Persisted legacy layouts may still contain this field. */
   allowWithoutKyc?: boolean;
}

export interface PageCategory {
   type: 'category';
   categoryKey: string;
   kycVisibility?: PageKycVisibility;
   /** @deprecated Persisted legacy layouts may still contain this field. */
   allowWithoutKyc?: boolean;
}

export type PageItem = PageSlot | PageCategory;

export interface PageSection {
   type: 'hero' | 'actions' | 'widgets' | 'service' | 'service-categories';
   sectionId: string;
   direction?: 'horizontal' | 'vertical';
   titleKey?: string;
   eyebrowKey?: string;
   descriptionKey?: string;
   metricKey?: string;
   items?: PageItem[];
}

export interface PageCatalogItem {
   pageName: string;
   path: string;
   labelFa: string;
   labelEn: string;
   status: 'draft' | 'published' | 'inactive';
   version: number;
   hasUnpublishedChanges: boolean;
   showInMenu: boolean;
   kycVisibility?: PageKycVisibility;
   icon?: string;
   iconType?: PortalIconType;
   widgets: string[];
   sections: PageSection[];
}

export type PageActionBarBadge = ActionBarBadge;

export interface PageActionBarAction {
   iconUrl?: string;
   iconType?: PortalIconType;
   pageName?: string;
   badge?: PageActionBarBadge;
}

/** An uploaded action-bar image: its asset key and whether it is a Lottie. */
export interface ActionBarUpload {
   url: string;
   type: PortalIconType;
}

export interface PageActionBarLogo {
   url: string;
   type: PortalIconType;
   pageName?: string;
   replayIntervalSeconds?: number;
   speed?: number;
}

/** Which part of the action bar an editor dialog changes. */
export type ActionBarTarget = 'logo' | 'title' | 'left' | 'right';

export interface PageActionBar {
   logo?: PageActionBarLogo;
   left?: PageActionBarAction;
   right?: PageActionBarAction;
   title?: string;
   fixed?: boolean;
   backgroundColor?: string;
}

export interface PageLayout {
   layout: string;
   sections: PageSection[];
   path?: string;
   category?: string;
   icon?: string;
   iconType?: PortalIconType;
   backgroundImage?: string;
   backgroundColor?: string;
   fullBleed?: boolean;
   padding?: string;
   actionBar?: PageActionBar | null;
   order?: number;
   labelFa?: string;
   labelEn?: string;
   showInMenu?: boolean;
   kycVisibility?: PageKycVisibility;
   visibleRoles?: string[];
   visibleUsers?: string[];
   requiredPermissions?: string[];
}

export type PageLayoutDraft = PageLayout & PageDraftSnapshot;

export interface WidgetRelease {
   widgetId: string;
   version: string;
   displayName?: string;
   elementTag: string;
   buildUrl?: string;
   integrity?: string;
   channel: 'stable' | 'blue' | 'green' | 'canary';
   status: 'active' | 'paused' | 'archived';
   rolloutPercent?: number;
}

export interface SlotTarget {
   sectionId: string;
   slotId: string;
}

export interface PortalCatalogItem {
   portalName: string;
   displayName: string;
   portalType: string;
   status: string;
   defaultLang: string;
   /** Public hosts of the portal; previews open on the first one. */
   domains?: string[];
}

export interface LayoutSlotView extends PageSlot {
   sectionId: string;
}
