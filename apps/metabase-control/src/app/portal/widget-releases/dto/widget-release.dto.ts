import {
   IsArray,
   IsIn,
   IsInt,
   IsObject,
   IsOptional,
   IsString,
   Max,
   Min
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
   type WidgetReleaseChannel,
   type WidgetReleaseStatus
} from '@metabase-workspace/control/contracts';

export class WidgetReleaseDto {
   @ApiProperty({ example: 'card-service-0.1.0' })
   @IsString()
   widgetId!: string;
   @ApiProperty({ example: '0.1.0' })
   @IsString()
   version!: string;
   @ApiPropertyOptional({
      enum: ['content', 'authentication'],
      example: 'content'
   })
   @IsOptional()
   @IsIn(['content', 'authentication'])
   kind?: 'content' | 'authentication';
   @ApiPropertyOptional({ example: 'Card service' })
   @IsOptional()
   @IsString()
   displayName?: string;
   @ApiPropertyOptional({ example: '/assets/icons/card.svg' })
   @IsOptional()
   @IsString()
   logoUrl?: string;
   @ApiPropertyOptional({ example: 'metabase-card-service' })
   @IsOptional()
   @IsString()
   elementTag?: string;
   @ApiProperty({ example: '/assets/widgets/card-service-0.1.0.fa.js' })
   @IsString()
   buildUrl!: string;
   @ApiPropertyOptional({ example: 'sha384-base64Digest' })
   @IsOptional()
   @IsString()
   integrity?: string;
   @ApiPropertyOptional({ example: 'widgets/card-service/0.1.0/fa.js' })
   @IsOptional()
   @IsString()
   artifactKey?: string;
   @ApiPropertyOptional({ example: '/assets/widgets/card-service-0.1.0.fa.js' })
   @IsOptional()
   @IsString()
   buildUrlFa?: string;
   @ApiPropertyOptional({ example: 'sha384-base64Digest' })
   @IsOptional()
   @IsString()
   integrityFa?: string;
   @ApiPropertyOptional({ example: 'widgets/card-service/0.1.0/fa.js' })
   @IsOptional()
   @IsString()
   artifactKeyFa?: string;
   @ApiPropertyOptional({
      example: '/assets/widgets/card-service-0.1.0.manifest.json'
   })
   @IsOptional()
   @IsString()
   metadataUrl?: string;
   @ApiPropertyOptional({ example: 'sha384-base64Digest' })
   @IsOptional()
   @IsString()
   metadataIntegrity?: string;
   @ApiPropertyOptional({ example: 'widgets/card-service/0.1.0/manifest.json' })
   @IsOptional()
   @IsString()
   metadataArtifactKey?: string;
   @ApiPropertyOptional({
      enum: ['stable', 'blue', 'green', 'canary'],
      example: 'stable'
   })
   @IsOptional()
   @IsIn(['stable', 'blue', 'green', 'canary'])
   channel?: WidgetReleaseChannel;
   @ApiPropertyOptional({
      enum: ['active', 'paused', 'archived'],
      example: 'active'
   })
   @IsOptional()
   @IsIn(['active', 'paused', 'archived'])
   status?: WidgetReleaseStatus;
   @ApiPropertyOptional({ example: 100, minimum: 0, maximum: 100 })
   @IsOptional()
   @IsInt()
   @Min(0)
   @Max(100)
   rolloutPercent?: number;
   @ApiPropertyOptional({
      type: 'object',
      additionalProperties: true,
      example: { currency: 'IRR' }
   })
   @IsOptional()
   @IsObject()
   config?: Record<string, unknown>;
   @ApiPropertyOptional({
      type: 'object',
      additionalProperties: { type: 'string' },
      example: { cards: '/api/proxy/card/v1/cards' }
   })
   @IsOptional()
   @IsObject()
   serviceRoutes?: Record<string, string>;
   @ApiPropertyOptional({ type: [String], example: ['card-service'] })
   @IsOptional()
   @IsArray()
   @IsString({ each: true })
   serviceKeys?: string[];
}

export class ChannelDto {
   @ApiProperty({
      enum: ['stable', 'blue', 'green', 'canary'],
      example: 'stable'
   })
   @IsIn(['stable', 'blue', 'green', 'canary'])
   channel!: WidgetReleaseChannel;
}

export class StatusDto {
   @ApiProperty({ enum: ['active', 'paused', 'archived'], example: 'active' })
   @IsIn(['active', 'paused', 'archived'])
   status!: WidgetReleaseStatus;
}

export class UploadDto {
   @ApiProperty({ example: 'card-service-0.1.0' })
   @IsString()
   widgetId!: string;
   @ApiProperty({ example: '0.1.0' })
   @IsString()
   version!: string;
   @ApiPropertyOptional({
      enum: ['content', 'authentication'],
      example: 'content'
   })
   @IsOptional()
   @IsIn(['content', 'authentication'])
   kind?: 'content' | 'authentication';
}
