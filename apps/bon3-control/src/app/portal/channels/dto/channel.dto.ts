import { IsArray, IsBoolean, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ChannelPolicyDto {
   @ApiProperty({ example: true })
   @IsBoolean()
   enabled!: boolean;
   @ApiProperty({ type: [String], example: ['https://app.example.ir'] })
   @IsArray()
   @IsString({ each: true })
   allowedOrigins!: string[];
}
