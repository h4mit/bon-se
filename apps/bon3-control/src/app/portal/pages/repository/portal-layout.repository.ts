import type {
   PortalMenuItem,
   RenderedPortalLayout,
   RenderedPortalLayoutResolution,
   PortalWidgetProxyAccess
} from '../types/portal-layout.repository.types';
import type {
   KycLevel,
   PortalLayoutSchema,
   PortalPageMeta,
   PageDraftSnapshot,
   PublishedPageDraft,
   SavedPageDraft,
   ViewerClaims
} from '@bon3/control-contracts';

/**
 * Page layouts of a portal: authoring (draft/publish) and the viewer-facing
 * reads that apply menu, audience and KYC rules. Also the DI token; the
 * implementation is bound in `PortalModule`.
 */
export abstract class PortalLayoutRepository {
   abstract routes(portalName: string): Promise<string[]>;

   abstract exists(portalName: string, pageName: string): Promise<boolean>;

   abstract layout(
      portalName: string,
      pageName: string
   ): Promise<PortalLayoutSchema & PortalPageMeta & PageDraftSnapshot>;

   abstract save(
      portalName: string,
      pageName: string,
      schema: PortalLayoutSchema,
      expectedDraftRevision: string | null,
      meta?: Partial<PortalPageMeta>
   ): Promise<SavedPageDraft>;

   abstract assign(
      portalName: string,
      pageName: string,
      sectionId: string,
      slotId: string,
      widgetId: string,
      expectedDraftRevision: string
   ): Promise<SavedPageDraft>;

   abstract publish(
      portalName: string,
      pageName: string,
      expectedDraftRevision: string
   ): Promise<PublishedPageDraft>;

   abstract menuItems(
      portalName: string,
      lang: 'fa' | 'en',
      claims: ViewerClaims | null
   ): Promise<PortalMenuItem[]>;

   abstract rendered(
      portalName: string,
      pagePath: string,
      locale?: 'fa' | 'en',
      claims?: ViewerClaims | null,
      preview?: boolean
   ): Promise<RenderedPortalLayout | null>;

   abstract resolveRendered(
      portalName: string,
      pagePath: string,
      locale?: 'fa' | 'en',
      claims?: ViewerClaims | null,
      preview?: boolean
   ): Promise<RenderedPortalLayoutResolution>;

   abstract canInvokeForKyc(
      portalName: string,
      widgetId: string,
      kycLevel: KycLevel | null
   ): Promise<boolean>;

   abstract hasAnyPublishedWidget(
      portalName: string,
      widgetIds: readonly string[]
   ): Promise<boolean>;

   abstract widgetProxyAccess(
      portalName: string,
      widgetIds: readonly string[],
      claims: ViewerClaims | null
   ): Promise<PortalWidgetProxyAccess>;

   /** Access to the one GET path a published page's action bar badge reads. */
   abstract actionBarProxyAccess(
      portalName: string,
      serviceKey: string,
      path: string,
      claims: ViewerClaims | null
   ): Promise<PortalWidgetProxyAccess>;
}
