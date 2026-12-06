import { IsArray, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WidgetVersionDto {
   @ApiProperty({ example: 'card-service-0.1.0' })
   @IsString()
   widgetId!: string;
   @ApiProperty({ example: '0.1.0' })
   @IsString()
   version!: string;
}

export class WidgetBindingDto {
   @ApiProperty({ example: 'metabank' })
   @IsString()
   portalName!: string;
   @ApiProperty({ example: 'card-service-0.1.0' })
   @IsString()
   widgetId!: string;
   @ApiProperty({ example: 'card-service' })
   @IsString()
   serviceId!: string;
   @ApiProperty({ type: [String], example: ['GET'] })
   @IsArray()
   @IsString({ each: true })
   methods!: string[];
   @ApiProperty({ type: [String], example: ['page'] })
   @IsArray()
   @IsString({ each: true })
   queryParams!: string[];
   @ApiProperty({ type: [String], example: ['card.open'] })
   @IsArray()
   @IsString({ each: true })
   intentActions!: string[];
}
