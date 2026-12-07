import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, ValidateIf } from 'class-validator';
import { PAGE_DRAFT_TOKEN } from './page-draft-revision.dto';
import { LayoutDto } from './page.dto';

export class SavePageLayoutDto extends LayoutDto {
   @ApiProperty({
      type: String,
      nullable: true,
      example: 'legacy:7',
      description:
         'Revision from the editor snapshot, or null to create a new page.'
   })
   @ValidateIf((_object, value: unknown) => value !== null)
   @IsString()
   @Matches(PAGE_DRAFT_TOKEN)
   draftRevision!: string | null;
}
