import { BadRequestException } from '@nestjs/common';
import { supportsWidgetReleaseRuntime } from '@bon3/control-contracts';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';

/** The upload route accepts JS bundles and optional JSON release metadata. */
export function validateWidgetRuntime(file: StoredUploadFile): void {
   if (/\.json$/i.test(file.originalname)) {
      let metadata: unknown;
      try {
         metadata = JSON.parse(file.buffer.toString('utf8'));
      } catch {
         throw new BadRequestException('invalid_widget_release_metadata');
      }
      if (
         metadata &&
         typeof metadata === 'object' &&
         'runtime' in metadata &&
         !supportsWidgetReleaseRuntime(metadata.runtime)
      ) {
         throw new BadRequestException('unsupported_widget_runtime');
      }
   }
}
