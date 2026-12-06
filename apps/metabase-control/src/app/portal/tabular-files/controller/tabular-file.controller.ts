import {
   Controller,
   HttpCode,
   Post,
   Req,
   UploadedFile,
   UseInterceptors
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
   ApiBody,
   ApiConsumes,
   ApiCookieAuth,
   ApiOperation,
   ApiTags
} from '@nestjs/swagger';
import { CsrfExempt } from '../../../auth/access/decorator/csrf-exempt.decorator';
import type { AuthRequest } from '../../../auth/session/types/auth-request.types';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';
import { TABULAR_FILE_MAX_UPLOAD_BYTES } from '../helper/tabular-file.limits';
import { TabularFileService } from '../service/tabular-file.service';
import type { TabularFileTable } from '../types/tabular-file.types';

@ApiTags('Portal / Tabular files')
@ApiCookieAuth('mb_access')
@Controller('portal/tabular-files')
export class TabularFileController {
   constructor(private readonly tabularFiles: TabularFileService) {}

   @ApiOperation({
      summary: 'Convert an uploaded xlsx or csv file to JSON rows',
      description:
         'Signed-in viewers only. Reads the first sheet and stores nothing. Cells are returned as text.'
   })
   @ApiConsumes('multipart/form-data')
   @ApiBody({
      schema: {
         type: 'object',
         required: ['file'],
         properties: {
            file: {
               type: 'string',
               format: 'binary',
               description: 'A .xlsx or .csv file, maximum 2 MiB'
            }
         }
      }
   })
   // Like the service proxy this serves widgets, which never read cookies; it
   // changes nothing and answers only the viewer's own upload.
   @CsrfExempt()
   @HttpCode(200)
   @Post('convert')
   @UseInterceptors(
      FileInterceptor('file', {
         limits: {
            fileSize: TABULAR_FILE_MAX_UPLOAD_BYTES,
            files: 1,
            fields: 0
         }
      })
   )
   convert(
      @Req() request: AuthRequest,
      @UploadedFile() file?: StoredUploadFile
   ): Promise<TabularFileTable> {
      return this.tabularFiles.convert(file, request.user?.phone ?? '');
   }
}
