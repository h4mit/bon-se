import { Type } from 'class-transformer';
import {
   IsInt,
   IsOptional,
   IsString,
   Matches,
   Max,
   MaxLength,
   Min,
   MinLength
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export class CommunicationQueryDto {
   @ApiPropertyOptional({ example: 0, minimum: 0 })
   @IsOptional()
   @Type(() => Number)
   @IsInt()
   @Min(0)
   @Max(Number.MAX_SAFE_INTEGER)
   after = 0;
}
export class SendMessageDto {
   @ApiProperty({ example: 'Hello', maxLength: 4000 })
   @IsString()
   @MinLength(1)
   @MaxLength(4000)
   @Matches(/\S/u)
   text!: string;
   @ApiProperty({ example: 'message-01', maxLength: 128 })
   @IsString()
   @Matches(/^[a-zA-Z0-9_-]{8,128}$/)
   idempotencyKey!: string;
}
export class CreateNotificationDto extends SendMessageDto {
   @ApiProperty({ example: 'New update', maxLength: 160 })
   @IsString()
   @MinLength(1)
   @MaxLength(160)
   @Matches(/\S/u)
   title!: string;
}
export class CommunicationTargetDto {
   @ApiProperty({ example: 'bon3-partner' })
   @Matches(/^[a-z0-9][a-z0-9-]{0,63}$/)
   portalName!: string;
   @ApiProperty({ example: '0123456789abcdef01234567' })
   @Matches(/^[a-f0-9]{24}$/)
   userId!: string;
}
export class CommunicationPortalParamsDto {
   @ApiProperty() @Matches(/^[a-z0-9][a-z0-9-]{0,63}$/) portalName!: string;
   @ApiProperty() @Matches(/^(fa|en)$/) lang!: string;
}
export class NotificationIdDto extends CommunicationPortalParamsDto {
   @ApiProperty()
   @Matches(/^[a-f0-9]{24}$/)
   id!: string;
}

export class ConversationIdDto extends CommunicationPortalParamsDto {
   @ApiProperty({ example: 'assistant-01' })
   @Matches(/^[a-zA-Z0-9_-]{1,128}$/)
   conversationId!: string;
}
