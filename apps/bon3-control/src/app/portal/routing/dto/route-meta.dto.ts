import { IsObject, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RouteMetaDto {
   @ApiPropertyOptional({ example: 'dashboard' })
   @IsOptional()
   @IsString()
   pathSuffix?: string;
   @ApiPropertyOptional({
      type: 'object',
      additionalProperties: true,
      example: { title: 'Dashboard', requiresAuth: true }
   })
   @IsOptional()
   @IsObject()
   metaJson?: Record<string, unknown>;
}
