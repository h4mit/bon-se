/**
 * Describes the artifact metadata published alongside a widget bundle.
 * Both installed and remote widgets carry a manifest.
 */
export interface WidgetReleaseManifest {
   /** Manifest schema version understood by the portal runtime. */
   schemaVersion: 1;

   /** Release identifier composed from widget name and version. */
   widgetId: string;

   /** Semantic version of this release, e.g. "1.2.0" */
   version: string;

   /** Declares where the release can be assigned by the control plane. */
   kind?: 'content' | 'authentication';

   /** Custom element tag that the widget registers, e.g. "mbw-loan-overview" */
   elementTag: string;

   /**
    * Entry script filename relative to the bundle root, e.g. "index.js".
    * Required for remote widgets served from object storage unless localized
    * entries are provided through `locales`.
    */
   entry: string;

   /**
    * Optional locale-specific entry scripts. When present, the host chooses the
    * entry matching the active runtime locale and falls back to `entry`.
    */
   locales?: Partial<Record<'fa' | 'en', string>>;

   /**
    * Optional Subresource Integrity hash for `entry`, or per-locale hashes when
    * `locales` is used.
    */
   integrity?: string | Partial<Record<'fa' | 'en', string>>;

   /**
    * Global variable name exposed on `window` after the script loads.
    * Used as an optional alternative to `window.MetaBaseWidgets`.
    */
   globalName?: string;

   /** Human-readable label shown in the control portal, e.g. "Loan Overview" */
   displayName?: string;

   /** Shared production runtime that must be loaded before this widget. */
   runtime?: WidgetRuntimeRequirement;
}

export interface WidgetRuntimeRequirement {
   /** Stable runtime family, e.g. "metabase-angular". */
   id: string;
   /** Exact immutable runtime version used to compile the widget. */
   version: string;
   /** Optional URL when the host does not embed the runtime itself. */
   scriptUrl?: string;
   /** Optional SHA-256 Subresource Integrity value. */
   integrity?: string;
   /** `module` when the runtime is an ES module (it lazy-loads its own chunks). */
   scriptType?: 'classic' | 'module';
}
