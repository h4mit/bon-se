import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString, Length } from 'class-validator';

export class AdministrativeHistoryQueryDto {
   @ApiPropertyOptional()
   @IsOptional()
   @IsMongoId()
   before?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsMongoId()
   actorId?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @Length(1, 128)
   action?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @Length(1, 64)
   targetType?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @Length(1, 256)
   targetId?: string;

   @ApiPropertyOptional()
   @IsOptional()
   @IsString()
   @Length(1, 128)
   portalName?: string;
}
