import {
   ArrayMaxSize,
   IsArray,
   IsBoolean,
   IsIn,
   IsInt,
   IsNotEmpty,
   IsNumber,
   IsOptional,
   IsString,
   Matches,
   Max,
   Min,
   ValidateIf,
   ValidateNested
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
   ACTION_BAR_BADGE_KEY_PATTERN,
   ACTION_BAR_BADGE_MAX_REFRESH_SECONDS,
   ACTION_BAR_BADGE_MIN_REFRESH_SECONDS,
   ACTION_BAR_RESPONSE_FIELD_PATTERN,
   ACTION_BAR_SERVICE_PATH_PATTERN,
   WIDGET_PERMISSION_PATTERN
} from '@bon3/control-validators';

import { PageDraftRevisionDto } from './page-draft-revision.dto';

export class LayoutActionBarBadgeDto {
   @IsIn(['intent', 'service']) source!: 'intent' | 'service';
   @IsIn(['count', 'dot']) style!: 'count' | 'dot';

   @ValidateIf((badge: LayoutActionBarBadgeDto) => badge.source === 'intent')
   @Matches(ACTION_BAR_BADGE_KEY_PATTERN)
   key?: string;

   @ValidateIf((badge: LayoutActionBarBadgeDto) => badge.source === 'service')
   @Matches(/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/)
   serviceKey?: string;

   @ValidateIf((badge: LayoutActionBarBadgeDto) => badge.source === 'service')
   @Matches(ACTION_BAR_SERVICE_PATH_PATTERN)
   path?: string;

   @ValidateIf((badge: LayoutActionBarBadgeDto) => badge.source === 'service')
   @Matches(ACTION_BAR_RESPONSE_FIELD_PATTERN)
   field?: string;

   @IsOptional()
   @IsInt()
   @Min(ACTION_BAR_BADGE_MIN_REFRESH_SECONDS)
   @Max(ACTION_BAR_BADGE_MAX_REFRESH_SECONDS)
   refreshSeconds?: number;
}

export class LayoutActionBarActionDto {
   @IsOptional() @IsString() iconUrl?: string;
   @IsOptional() @IsIn(['static', 'lottie']) iconType?: 'static' | 'lottie';
   @IsOptional() @IsString() pageName?: string;

   @IsOptional()
   @ValidateNested()
   @Type(() => LayoutActionBarBadgeDto)
   badge?: LayoutActionBarBadgeDto;
}

export class LayoutActionBarLogoDto {
   @IsString() @IsNotEmpty() url!: string;
   @IsIn(['static', 'lottie']) type!: 'static' | 'lottie';
   @IsOptional() @IsString() @IsNotEmpty() pageName?: string;
   @IsOptional() @IsInt() @Min(2) @Max(600) replayIntervalSeconds?: number;
   @IsOptional() @IsNumber() @Min(0.1) @Max(3) speed?: number;
}

export class LayoutActionBarDto {
   @IsOptional()
   @ValidateNested()
   @Type(() => LayoutActionBarLogoDto)
   logo?: LayoutActionBarLogoDto;

   @IsOptional()
   @ValidateNested()
   @Type(() => LayoutActionBarActionDto)
   left?: LayoutActionBarActionDto;

   @IsOptional()
   @ValidateNested()
   @Type(() => LayoutActionBarActionDto)
   right?: LayoutActionBarActionDto;

   @IsOptional() @IsString() title?: string;
   @IsOptional() @IsBoolean() fixed?: boolean;
   @IsOptional() @IsString() backgroundColor?: string;
}

export class LayoutDto {
   @ApiProperty({ example: 'dashboard' })
   @IsString()
   layout!: string;
   @ApiProperty({ type: () => [LayoutSectionDto] })
   @IsArray()
   @ValidateNested({ each: true })
   @Type(() => LayoutSectionDto)
   sections!: LayoutSectionDto[];
   @ApiProperty({ example: 'dashboard' })
   @IsString()
   path!: string;
   @ApiProperty({ example: 'main' })
   @IsString()
   category!: string;
   @ApiProperty({
      example: 'PAGE',
      description:
         'Named icon or uploaded asset key. When iconType is lottie, use the key returned by the page-icon upload endpoint.'
   })
   @IsString()
   icon!: string;
   @ApiPropertyOptional({
      enum: ['static', 'lottie'],
      example: 'lottie',
      description:
         'Optional page/menu icon type. static covers existing images and named icons; lottie requires a .lottie asset key returned by the page-icon upload endpoint. Omitted legacy values read as static.'
   })
   @IsOptional()
   @IsIn(['static', 'lottie'])
   iconType?: 'static' | 'lottie';
   @ApiPropertyOptional({ example: '/assets/pages/dashboard.webp' })
   @IsOptional()
   @IsString()
   backgroundImage?: string;
   @ApiPropertyOptional({ example: '#ffffff' })
   @IsOptional()
   @IsString()
   backgroundColor?: string;
   @ApiPropertyOptional({ example: true })
   @IsOptional()
   @IsBoolean()
   fullBleed?: boolean;
   @ApiPropertyOptional({ example: '1rem' })
   @IsOptional()
   @IsString()
   padding?: string;
   @ApiProperty({ example: 0, minimum: 0 })
   @IsInt()
   @Min(0)
   order!: number;
   @ApiProperty({ example: 'خانه' })
   @IsString()
   labelFa!: string;
   @ApiProperty({ example: 'Home' })
   @IsString()
   labelEn!: string;
   @ApiProperty({ example: true })
   @IsBoolean()
   showInMenu!: boolean;
   @ApiPropertyOptional({
      enum: ['all', 'registered', 'verified'],
      example: 'verified',
      default: 'verified',
      description:
         'Exact page visibility by KYC level. This applies to menu and direct page access.'
   })
   @IsOptional()
   @IsIn(['all', 'registered', 'verified'])
   kycVisibility?: 'all' | 'registered' | 'verified';
   @ApiPropertyOptional({ type: [String], example: [] })
   @IsOptional()
   @IsArray()
   @IsString({ each: true })
   visibleRoles?: string[];
   @ApiPropertyOptional({ type: [String], example: [] })
   @IsOptional()
   @IsArray()
   @IsString({ each: true })
   visibleUsers?: string[];
   @ApiPropertyOptional({ type: [String], example: ['pages.read'] })
   @IsOptional()
   @IsArray()
   @IsString({ each: true })
   requiredPermissions?: string[];

   @ApiPropertyOptional({
      type: () => LayoutActionBarDto,
      nullable: true,
      description: 'Optional page action bar; null or omitted removes it.'
   })
   @IsOptional()
   @ValidateNested()
   @Type(() => LayoutActionBarDto)
   actionBar?: LayoutActionBarDto | null;
}

export class LayoutItemDto {
   @ApiProperty({ enum: ['slot', 'service', 'category'], example: 'slot' })
   @IsIn(['slot', 'service', 'category'])
   type!: 'slot' | 'service' | 'category';
   @ApiPropertyOptional({ example: 'main-balance' })
   @ValidateIf((item: LayoutItemDto) => item.type === 'slot')
   @IsString()
   @IsNotEmpty()
   slotId?: string;
   @ApiPropertyOptional({ example: 'account-balance-0.1.1' })
   @IsOptional()
   @IsString()
   widgetId?: string;
   @ApiPropertyOptional({ example: 'card-service' })
   @ValidateIf((item: LayoutItemDto) => item.type === 'service')
   @IsString()
   @IsNotEmpty()
   serviceKey?: string;
   @ApiPropertyOptional({ example: 'daily-services' })
   @ValidateIf((item: LayoutItemDto) => item.type === 'category')
   @IsString()
   @IsNotEmpty()
   categoryKey?: string;
   @ApiPropertyOptional({ example: false, default: false })
   @IsOptional()
   @IsBoolean()
   allowWithoutKyc?: boolean;
   @ApiPropertyOptional({
      enum: ['all', 'registered', 'verified'],
      example: 'registered',
      description:
         'KYC visibility policy. all is visible at both levels; registered and verified are exact-level policies.'
   })
   @IsOptional()
   @IsIn(['all', 'registered', 'verified'])
   kycVisibility?: 'all' | 'registered' | 'verified';
   @ApiPropertyOptional({
      type: [String],
      example: ['widget:bon3-widget-loan:VIEW'],
      description:
         'Slot only: Keycloak widget permissions the viewer must all hold, from the portal permission catalog. Without them the slot renders as forbidden and its services answer 403.'
   })
   @ValidateIf(
      (item: LayoutItemDto) =>
         item.type === 'slot' && item.requiredPermissions !== undefined
   )
   @IsArray()
   @ArrayMaxSize(32)
   @Matches(WIDGET_PERMISSION_PATTERN, { each: true })
   requiredPermissions?: string[];
}

export class LayoutSectionDto {
   @ApiProperty({
      enum: ['hero', 'actions', 'widgets', 'service', 'service-categories'],
      example: 'widgets'
   })
   @IsIn(['hero', 'actions', 'widgets', 'service', 'service-categories'])
   type!: 'hero' | 'actions' | 'widgets' | 'service' | 'service-categories';
   @ApiProperty({ example: 'dashboard-main' })
   @IsString()
   sectionId!: string;
   @ApiPropertyOptional({
      enum: ['horizontal', 'vertical'],
      example: 'horizontal'
   })
   @IsOptional()
   @IsIn(['horizontal', 'vertical'])
   direction?: 'horizontal' | 'vertical';
   @ApiPropertyOptional({ example: 'dashboard.services.title' })
   @IsOptional()
   @IsString()
   titleKey?: string;
   @ApiPropertyOptional({ example: 'dashboard.services.eyebrow' })
   @IsOptional()
   @IsString()
   eyebrowKey?: string;
   @ApiPropertyOptional({ example: 'dashboard.services.description' })
   @IsOptional()
   @IsString()
   descriptionKey?: string;
   @ApiPropertyOptional({ example: 'dashboard.balance' })
   @IsOptional()
   @IsString()
   metricKey?: string;
   @ApiPropertyOptional({ type: () => [LayoutItemDto] })
   @IsOptional()
   @IsArray()
   @ValidateNested({ each: true })
   @Type(() => LayoutItemDto)
   items?: LayoutItemDto[];
}

export class AssignWidgetDto extends PageDraftRevisionDto {
   @ApiProperty({ example: 'dashboard-main' })
   @IsString()
   sectionId!: string;
   @ApiProperty({ example: 'main-balance' })
   @IsString()
   slotId!: string;
   @ApiProperty({ example: 'account-balance-0.1.1' })
   @IsString()
   widgetId!: string;
}

export class PageVisibilityDto extends PageDraftRevisionDto {
   @ApiProperty({ example: true })
   @IsBoolean()
   showInMenu!: boolean;
}

export class PageActiveDto extends PageDraftRevisionDto {
   @ApiProperty({ example: true })
   @IsBoolean()
   isActive!: boolean;
}
