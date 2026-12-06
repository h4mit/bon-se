import { Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SendMessageDto } from './communications.dto';
export class AgentMessageDto extends SendMessageDto {
   @ApiProperty({ example: 'assistant-01' })
   @Matches(/^[a-zA-Z0-9_-]{1,128}$/)
   conversationId!: string;
}
