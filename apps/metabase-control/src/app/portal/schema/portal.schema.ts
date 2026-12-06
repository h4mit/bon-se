import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import {
   PORTAL_KYC_CHECKS,
   type PortalKycCheck
} from '@metabase-workspace/control/contracts';

@Schema({ _id: false })
export class PortalPageEntity {
   @Prop({ required: true }) pageName!: string;
   @Prop({ required: true, default: '' }) path!: string;
   @Prop({ required: true, default: 'pages' }) category!: string;
   @Prop({ required: true, default: 'PAGE' }) icon!: string;
   @Prop({ type: String, enum: ['static', 'lottie'], default: 'static' })
   iconType?: 'static' | 'lottie';
   @Prop({ required: true, default: 100 }) order!: number;
   @Prop({ required: true, default: '' }) labelFa!: string;
   @Prop({ required: true, default: '' }) labelEn!: string;
   @Prop({ required: true, default: false }) showInMenu!: boolean;
   @Prop({
      type: String,
      enum: ['all', 'registered', 'verified'],
      required: true,
      default: 'verified'
   })
   kycVisibility!: 'all' | 'registered' | 'verified';
   @Prop({ type: [String], default: [] }) visibleRoles!: string[];
   @Prop({ type: [String], default: [] }) visibleUsers!: string[];
   @Prop({ type: [String], default: [] }) requiredPermissions!: string[];
   @Prop({ type: Object, required: true, default: {} }) draftSchema!: Record<
      string,
      unknown
   >;
   @Prop({ type: Object, required: true, default: {} })
   publishedSchema!: Record<string, unknown>;
   @Prop({ type: String, required: true, default: 'draft' }) status!:
      'draft' | 'published' | 'inactive';
   @Prop({ type: Number, required: true, default: 1 }) version!: number;
   /**
    * Incremented by every draft write and checked by publish, so a draft that
    * changed meanwhile is never published. No default: pages written before
    * it existed have none, which a publish matches as `null`.
    */
   @Prop({ type: Number }) draftRevision?: number;
   @Prop({ type: [String], default: [] }) widgets!: string[];
}

const PortalPageSchema = SchemaFactory.createForClass(PortalPageEntity);

@Schema({ _id: false })
export class PortalThemeEntity {
   @Prop({ required: true }) name!: string;
   @Prop({ type: Object, default: {} }) tokens!: Record<string, string>;
}

const PortalThemeSchema = SchemaFactory.createForClass(PortalThemeEntity);

@Schema({ _id: false })
export class PortalBrandingEntity {
   @Prop({ required: true, default: '' }) displayName!: string;
   @Prop({ required: true, default: '' }) shortName!: string;
   @Prop({ required: true, default: '' }) slogan!: string;
   @Prop({ type: String, default: '' }) seoTitle!: string;
   @Prop({ type: String, default: '' }) seoDescription!: string;
   @Prop({ type: [String], default: [] }) keywords!: string[];
   @Prop({ type: String, default: '' }) shareImage!: string;
   @Prop({ type: String, default: '' }) favicon!: string;
   @Prop({ type: Boolean, required: true, default: true }) indexable!: boolean;
   @Prop({ required: true, default: 'default' }) defaultTheme!: string;
   @Prop({ type: [PortalThemeSchema], default: [] })
   themes!: PortalThemeEntity[];
   @Prop({ type: [String], default: ['default'] })
   supportedThemes!: string[];
   @Prop({ type: Object, default: {} }) assetKeys!: Record<string, string>;
   @Prop({ type: Object, default: {} }) logoUrls!: Record<string, string>;
   @Prop({ type: Object, default: {} }) themeTokens!: Record<string, string>;
   @Prop({ type: Object, default: {} }) featureFlags!: Record<
      string,
      { enabled: boolean }
   >;
}

@Schema({ timestamps: true })
export class PortalEntity {
   @Prop({
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true
   })
   portalName!: string;
   @Prop({ required: true, default: '' }) displayName!: string;
   @Prop({ required: true, default: 'retail' }) portalType!:
      'retail' | 'business' | 'family' | 'private' | 'partner';
   @Prop({ required: true, default: 'active' }) status!:
      'active' | 'paused' | 'archived';
   @Prop({ type: [String], default: ['fa', 'en'] })
   supportedLanguages!: string[];
   @Prop({ type: [String], default: [] }) channels!: string[];
   @Prop({ type: [String], default: [] }) domains!: string[];
   @Prop({ type: String, default: '' }) authWidgetId!: string;
   @Prop({ type: Boolean, required: true, default: false })
   kycEnabled!: boolean;
   @Prop({ type: [String], enum: PORTAL_KYC_CHECKS, required: false })
   kycChecks?: PortalKycCheck[];
   @Prop({
      type: {
         endpointPath: { type: String, required: true },
         decisionPath: { type: String, required: true },
         registeredValues: { type: [String], default: [] },
         verifiedValues: { type: [String], default: [] }
      },
      required: false
   })
   profilePolicy?: {
      endpointPath: string;
      decisionPath: string;
      registeredValues: string[];
      verifiedValues: string[];
   };
   @Prop({
      type: {
         displayName: { type: String, default: '' },
         shortName: { type: String, default: '' },
         slogan: { type: String, default: '' },
         seoTitle: { type: String, default: '' },
         seoDescription: { type: String, default: '' },
         keywords: { type: [String], default: [] },
         shareImage: { type: String, default: '' },
         favicon: { type: String, default: '' },
         indexable: { type: Boolean, default: true },
         defaultTheme: { type: String, default: 'default' },
         themes: { type: [PortalThemeSchema], default: [] },
         supportedThemes: { type: [String], default: ['default'] },
         assetKeys: { type: Object, default: {} },
         logoUrls: { type: Object, default: {} },
         themeTokens: { type: Object, default: {} },
         featureFlags: { type: Object, default: {} }
      },
      default: {}
   })
   branding!: PortalBrandingEntity;
   @Prop({ type: [String], default: [] }) routes!: string[];
   @Prop({ type: [PortalPageSchema], default: [] }) pages!: PortalPageEntity[];
}

export const PortalSchema = SchemaFactory.createForClass(PortalEntity);
PortalSchema.index({ portalName: 1, 'pages.pageName': 1 });
PortalSchema.index({ domains: 1 });
