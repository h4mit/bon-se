import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export const PAGE_DRAFT_TOKEN = /^(?:legacy|[0-9a-f-]{36}):[0-9]{1,16}$/;

export class PageDraftRevisionDto {
   @ApiProperty({
      example: 'legacy:7',
      description:
         'Opaque draftRevision from the most recent page read or write.'
   })
   @IsString()
   @Matches(PAGE_DRAFT_TOKEN)
   draftRevision!: string;
}
