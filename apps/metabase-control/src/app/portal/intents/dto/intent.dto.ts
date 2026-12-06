import { IsObject, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class IntentDto {
   @ApiProperty({ example: 'transfer.open' })
   @IsString()
   action!: string;
   @ApiProperty({
      type: 'object',
      additionalProperties: true,
      example: { destination: 'iban' }
   })
   @IsObject()
   payload!: Record<string, unknown>;
}
