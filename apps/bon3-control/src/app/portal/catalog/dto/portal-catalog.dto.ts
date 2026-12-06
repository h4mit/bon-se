import {
   IsArray,
   ArrayNotEmpty,
   ArrayMaxSize,
   ArrayMinSize,
   ArrayUnique,
   IsBoolean,
   IsIn,
   IsObject,
   IsOptional,
   Matches,
   IsString,
   MaxLength,
   ValidateNested
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
   OMNI_CHANNELS,
   type PortalType,
   type PortalStatus,
   type OmniChannel,
   PORTAL_LANGUAGE_CODES,
   PortalLanguageCode,
   PORTAL_KYC_CHECKS,
   type PortalKycCheck
} from '@bon3/control-contracts';

export class PortalBrandingDto {
   @ApiProperty({ example: 'پورتال نمونه' })
   @IsString()
   displayName!: string;
   @ApiProperty({ example: 'Demo Portal' })
   @IsString()
   shortName!: string;
   @ApiPropertyOptional({ example: 'بانکداری هوشمند' })
   @IsOptional()
   @IsString()
   slogan?: string;
   @ApiPropertyOptional({
      example: 'پورتال نمونه | خدمات آنلاین'
   })
   @IsOptional()
   @IsString()
   @MaxLength(120)
   seoTitle?: string;
   @ApiPropertyOptional({
      example: 'دسترسی آنلاین به خدمات پورتال نمونه'
   })
   @IsOptional()
   @IsString()
   @MaxLength(320)
   seoDescription?: string;
   @ApiPropertyOptional({
      type: [String],
      example: ['شعبه مجازی بانک', 'بانکداری آنلاین']
   })
   @IsOptional()
   @IsArray()
   @IsString({ each: true })
   @MaxLength(64, { each: true })
   keywords?: string[];
   @ApiPropertyOptional({
      example: 'portal-assets/demo/share-image.webp'
   })
   @IsOptional()
   @IsString()
   @MaxLength(512)
   shareImage?: string;
   @ApiPropertyOptional({
      description: 'Bon3 asset ID used as this portal favicon',
      example: '0192f184-8b4c-7a86-94c8-23f01bf91d2a'
   })
   @IsOptional()
   @IsString()
   @MaxLength(512)
   favicon?: string;
   @ApiPropertyOptional({ example: true, default: true })
   @IsOptional()
   @IsBoolean()
   indexable?: boolean;
   @ApiPropertyOptional({
      type: 'object',
      additionalProperties: { type: 'string' },
      example: { logo: 'portals/demo/logo.svg' }
   })
   @IsOptional()
   @IsObject()
   assetKeys?: Record<string, string>;
   @IsString() defaultTheme!: string;
   @IsArray()
   @ArrayMinSize(1)
   @ArrayMaxSize(12)
   @ValidateNested({ each: true })
   @Type(() => PortalThemeDto)
   themes!: PortalThemeDto[];
   @ApiPropertyOptional({ type: [String], example: ['light', 'dark'] })
   @IsOptional()
   @IsArray()
   @IsString({ each: true })
   supportedThemes?: string[];
   @ApiProperty({
      type: 'object',
      additionalProperties: { type: 'string' },
      example: { light: '/api/admin/portal-catalog/assets/logo-key' }
   })
   @IsObject()
   logoUrls!: Record<string, string>;
   @ApiProperty({
      type: 'object',
      additionalProperties: { type: 'string' },
      example: { primaryColor: '#1769aa', borderRadius: '12px' }
   })
   @IsObject()
   themeTokens!: Record<string, string>;
   @ApiProperty({
      type: 'object',
      additionalProperties: {
         type: 'object',
         properties: { enabled: { type: 'boolean' } }
      },
      example: { registration: { enabled: true } }
   })
   @IsObject()
   featureFlags!: Record<string, { enabled: boolean }>;
}

export class PortalThemeDto {
   @IsString() name!: string;
   @IsObject() tokens!: Record<string, string>;
}

export class PortalProfilePolicyDto {
   @IsString()
   @Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' &&
      /^\/api\/metapod\/v1\/[a-z0-9/_-]+$/.test(value)
         ? '/bon3/me'
         : value
   )
   @IsIn(['/bon3/me'])
   endpointPath!: string;

   @IsString()
   @Matches(/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/)
   decisionPath!: string;

   @IsArray()
   @ArrayNotEmpty()
   @ArrayMaxSize(20)
   @IsString({ each: true })
   registeredValues!: string[];

   @IsArray()
   @ArrayNotEmpty()
   @ArrayMaxSize(20)
   @IsString({ each: true })
   verifiedValues!: string[];
}

export class PortalCatalogDto {
   @ApiProperty({ example: 'demo' })
   @Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim().toLowerCase() : value
   )
   @IsString()
   @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
   portalName!: string;
   @ApiProperty({ example: 'پورتال نمونه' })
   @IsString()
   displayName!: string;
   @ApiProperty({
      enum: ['retail', 'business', 'family', 'private', 'partner'],
      example: 'retail'
   })
   @IsIn(['retail', 'business', 'family', 'private', 'partner'])
   portalType!: PortalType;
   @ApiProperty({ enum: ['active', 'paused', 'archived'], example: 'active' })
   @IsIn(['active', 'paused', 'archived'])
   status!: PortalStatus;
   @ApiProperty({ type: [String], example: ['fa', 'en'] })
   @IsArray()
   @ArrayNotEmpty()
   @IsIn(PORTAL_LANGUAGE_CODES, { each: true })
   supportedLanguages!: PortalLanguageCode[];
   @ApiProperty({ enum: OMNI_CHANNELS, isArray: true, example: ['web', 'pwa'] })
   @IsArray()
   @ArrayNotEmpty()
   @IsIn(OMNI_CHANNELS, { each: true })
   channels!: OmniChannel[];
   @ApiProperty({ type: [String], example: ['portal.example.com'] })
   @IsArray()
   @IsString({ each: true })
   domains!: string[];
   @ApiPropertyOptional({ example: 'widget-demo-auth-0.1.0' })
   @IsOptional()
   @IsString()
   authWidgetId?: string;
   @ApiPropertyOptional({ example: true, default: false })
   @IsOptional()
   @IsBoolean()
   kycEnabled?: boolean;
   @ApiPropertyOptional({
      enum: PORTAL_KYC_CHECKS,
      isArray: true,
      example: ['route', 'layout', 'proxy']
   })
   @IsOptional()
   @IsArray()
   @ArrayMaxSize(PORTAL_KYC_CHECKS.length)
   @ArrayUnique()
   @IsIn(PORTAL_KYC_CHECKS, { each: true })
   kycChecks?: PortalKycCheck[];
   @ApiPropertyOptional({ type: () => PortalProfilePolicyDto })
   @IsOptional()
   @IsObject()
   @ValidateNested()
   @Type(() => PortalProfilePolicyDto)
   profilePolicy?: PortalProfilePolicyDto;
   @ApiProperty({ type: () => PortalBrandingDto })
   @IsObject()
   @ValidateNested()
   @Type(() => PortalBrandingDto)
   branding!: PortalBrandingDto;
}
