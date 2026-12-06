import type {
   WidgetReleaseManifest,
   WidgetRuntimeRequirement
} from './manifest.types';

/**
 * Registration record for a widget that is compiled directly into the
 * consumer application bundle (i.e. not loaded from a remote URL).
 *
 * The consumer app calls `WidgetRegistry.registerInstalled(...)` for each
 * installed widget during application bootstrap.
 */
export interface InstalledWidgetRegistration {
   /** Must match `WidgetReleaseManifest.widgetId` */
   widgetId: string;

   /** Custom element tag already defined in the app bundle */
   elementTag: string;
}

/**
 * Registration record for a widget whose JavaScript bundle is fetched at
 * runtime from a remote URL (object storage, CDN, etc.).
 *
 * The consumer app calls `WidgetRegistry.registerRemote(...)` for each
 * remote widget slot defined in the portal runtime schema.
 */
export interface RemoteWidgetRegistration {
   /** Must match `WidgetReleaseManifest.widgetId` */
   widgetId: string;

   /** Custom element tag that the remote script will define */
   elementTag: string;

   /** Absolute URL to the widget entry script, e.g. "https://cdn.example.com/widgets/loan-overview/index.js" */
   scriptUrl: string;

   /**
    * Optional SHA-256 integrity hash for Subresource Integrity (SRI) checks.
    * Format: "sha256-<base64>", same as the `integrity` attribute on <script>.
    */
   integrity?: string;

   /** Runtime dependency loaded and verified before the widget script. */
   runtime?: WidgetRuntimeRequirement;

   /** Convenience copy of the manifest; not required but useful for tooling */
   manifest?: WidgetReleaseManifest;
}

/** Union of all possible widget registrations */
export type WidgetRegistration =
   InstalledWidgetRegistration | RemoteWidgetRegistration;

/** Type guard — returns true when `reg` is a remote widget registration */
export function isRemoteWidget(
   reg: WidgetRegistration
): reg is RemoteWidgetRegistration {
   return 'scriptUrl' in reg;
}
