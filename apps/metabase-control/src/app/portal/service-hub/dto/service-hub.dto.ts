import {
   IsArray,
   IsBoolean,
   IsIn,
   IsInt,
   IsOptional,
   IsString,
   Min,
   ValidateNested
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ServiceItemDto {
   @ApiProperty({ example: 'cards' })
   @IsString()
   key!: string;
   @ApiProperty({ example: 'cards' })
   @IsString()
   route!: string;
   @ApiPropertyOptional({ example: 'card-service' })
   @IsOptional()
   @IsString()
   serviceKey?: string;
   @ApiProperty({ example: 'card-service-0.1.0' })
   @IsString()
   widgetId!: string;
   @ApiProperty({ example: 'credit-card' })
   @IsString()
   icon!: string;
   @ApiProperty({ example: 'کارت‌ها' })
   @IsString()
   labelFa!: string;
   @ApiProperty({ example: 'Cards' })
   @IsString()
   labelEn!: string;
   @ApiPropertyOptional({
      enum: ['stable', 'blue-green', 'canary'],
      example: 'stable'
   })
   @IsOptional()
   @IsIn(['stable', 'blue-green', 'canary'])
   rolloutMode?: 'stable' | 'blue-green' | 'canary';
   @ApiPropertyOptional({ example: '0.1.0' })
   @IsOptional()
   @IsString()
   widgetVersion?: string;
   @ApiPropertyOptional({ example: '/assets/widgets/card-service-0.1.0.fa.js' })
   @IsOptional()
   @IsString()
   widgetBuildUrl?: string;
   @ApiPropertyOptional({ example: 'metabase-card-service' })
   @IsOptional()
   @IsString()
   widgetElementTag?: string;
   @ApiProperty({ type: [String], example: ['GET'] })
   @IsArray()
   @IsString({ each: true })
   methods!: string[];
   @ApiProperty({ type: [String], example: ['page'] })
   @IsArray()
   @IsString({ each: true })
   queryParams!: string[];
   @ApiProperty({ type: [String], example: ['customer'] })
   @IsArray()
   @IsString({ each: true })
   visibleRoles!: string[];
   @ApiProperty({ type: [String], example: [] })
   @IsArray()
   @IsString({ each: true })
   visibleUsers!: string[];
   @ApiProperty({ type: [String], example: ['cards.read'] })
   @IsArray()
   @IsString({ each: true })
   requiredPermissions!: string[];
   @ApiProperty({ type: [String], example: ['web', 'pwa'] })
   @IsArray()
   @IsString({ each: true })
   channels!: string[];
   @ApiPropertyOptional({ example: true, default: true })
   @IsOptional()
   @IsBoolean()
   isActive?: boolean;
   @ApiPropertyOptional({ example: false, default: false })
   @IsOptional()
   @IsBoolean()
   isDisabled?: boolean;
   @ApiPropertyOptional({ example: false, default: false })
   @IsOptional()
   @IsBoolean()
   isComingSoon?: boolean;
   @ApiPropertyOptional({ example: 0, minimum: 0 })
   @IsOptional()
   @IsInt()
   @Min(0)
   order?: number;
}

export class ServiceCategoryDto {
   @ApiProperty({ example: 'metabank' })
   @IsString()
   portalName!: string;
   @ApiProperty({ example: 'daily-services' })
   @IsString()
   key!: string;
   @ApiProperty({ example: 'grid' })
   @IsString()
   icon!: string;
   @ApiProperty({ example: 'دسترسی سریع' })
   @IsString()
   labelFa!: string;
   @ApiProperty({ example: 'Quick access' })
   @IsString()
   labelEn!: string;
   @ApiPropertyOptional({ example: true, default: true })
   @IsOptional()
   @IsBoolean()
   isActive?: boolean;
   @ApiPropertyOptional({ example: 0, minimum: 0 })
   @IsOptional()
   @IsInt()
   @Min(0)
   order?: number;
   @ApiProperty({ type: () => [ServiceItemDto] })
   @IsArray()
   @ValidateNested({ each: true })
   @Type(() => ServiceItemDto)
   services!: ServiceItemDto[];
}

export class ActiveDto {
   @ApiProperty({ example: true })
   @IsBoolean()
   isActive!: boolean;
}
