import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VersionDto {
   @ApiProperty({ example: 'portal-shell' })
   @IsString()
   name!: string;
   @ApiProperty({ example: '1.0.0' })
   @IsString()
   version!: string;
}

export class ErrorDto {
   @ApiProperty({ example: 'WIDGET_LOAD_FAILED' })
   @IsString()
   code!: string;
   @ApiProperty({ example: 'Widget bundle could not be loaded.' })
   @IsString()
   message!: string;
}
