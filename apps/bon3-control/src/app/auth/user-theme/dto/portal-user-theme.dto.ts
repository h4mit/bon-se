import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export class SelectPortalUserThemeDto {
   @ApiProperty({ example: 'sport' })
   @IsString()
   @Matches(/^[a-z][a-z0-9-]{0,39}$/)
   name!: string;
}
