import type { KycLevel } from '../../auth/types/auth.types';
import type { PortalIconType } from './portal-icon.types';

export type PortalKycVisibility = 'all' | 'registered' | 'verified';

export interface PortalLayoutKycAccess {
   kycVisibility?: PortalKycVisibility;
   /** @deprecated Use kycVisibility. Kept for persisted-layout compatibility. */
   allowWithoutKyc?: boolean;
}

export interface PortalLayoutSlot extends PortalLayoutKycAccess {
   type: 'slot';
   slotId: string;
   widgetId?: string;
   /** Keycloak `widget:<resource>:<scope>` keys the viewer must all hold. */
   requiredPermissions?: string[];
   /**
    * Rendered pages only: the viewer lacks the slot's permissions, so no
    * widget or release is sent and the shell shows a forbidden state.
    */
   access?: 'forbidden';
}

export interface PortalLayoutService extends PortalLayoutKycAccess {
   type: 'service';
   serviceKey: string;
}

export interface PortalLayoutCategory extends PortalLayoutKycAccess {
   type: 'category';
   categoryKey: string;
}

export type PortalLayoutItem =
   PortalLayoutSlot | PortalLayoutService | PortalLayoutCategory;

export type PortalLayoutDirection = 'horizontal' | 'vertical';

export interface PortalLayoutSection {
   type:
      | 'hero'
      | 'actions'
      | 'widgets'
      | 'slot'
      | 'service'
      | 'service-categories';
   sectionId: string;
   direction?: PortalLayoutDirection;
   titleKey?: string;
   eyebrowKey?: string;
   descriptionKey?: string;
   metricKey?: string;
   items?: PortalLayoutItem[];
}

export type ActionBarBadgeStyle = 'count' | 'dot';

/** A value a widget publishes with the `portal.action-bar.badge` intent. */
export interface ActionBarIntentBadge {
   source: 'intent';
   key: string;
   style: ActionBarBadgeStyle;
}

/**
 * A field of a registered service response, read with GET through the BFF
 * when the page opens, when the tab returns and every `refreshSeconds`.
 */
export interface ActionBarServiceBadge {
   source: 'service';
   serviceKey: string;
   path: string;
   field: string;
   style: ActionBarBadgeStyle;
   refreshSeconds?: number;
}

export type ActionBarBadge = ActionBarIntentBadge | ActionBarServiceBadge;

export interface ActionBarAction {
   iconUrl?: string;
   iconType?: PortalIconType;
   pageName?: string;
   badge?: ActionBarBadge;
}

/**
 * The page logo at the start of the action bar. A Lottie logo plays once on
 * load and again every `replayIntervalSeconds`, at `speed` (1 = authored).
 */
export interface ActionBarLogo {
   url: string;
   type: PortalIconType;
   pageName?: string;
   replayIntervalSeconds?: number;
   speed?: number;
}

export interface PortalActionBar {
   logo?: ActionBarLogo;
   left?: ActionBarAction;
   right?: ActionBarAction;
   title?: string;
   fixed?: boolean;
   backgroundColor?: string;
}

export interface PortalLayoutSchema {
   layout: string;
   sections: PortalLayoutSection[];
   backgroundImage?: string;
   backgroundColor?: string;
   fullBleed?: boolean;
   padding?: string;
   actionBar?: PortalActionBar | null;
}

export interface PortalPageMeta extends PortalLayoutKycAccess {
   path: string;
   category: string;
   icon: string;
   iconType?: PortalIconType;
   order: number;
   labelFa: string;
   labelEn: string;
   showInMenu: boolean;
   visibleRoles: string[];
   visibleUsers: string[];
   requiredPermissions: string[];
}

/** Why a viewer may not open a page (the 403 error code). */
export type PortalPageAccessError =
   'kyc_required' | 'kyc_level_forbidden' | 'page_forbidden';

export interface ViewerClaims {
   username: string;
   roles: string[];
   permissions: string[];
   kycLevel?: KycLevel;
}

export function portalKycVisibility(
   item: PortalLayoutKycAccess
): PortalKycVisibility {
   if (item.kycVisibility) return item.kycVisibility;
   return item.allowWithoutKyc === true ? 'all' : 'verified';
}

export function isPortalItemVisibleForKyc(
   item: PortalLayoutKycAccess,
   level: KycLevel | null
): boolean {
   const visibility = portalKycVisibility(item);
   return visibility === 'all' || visibility === level;
}
