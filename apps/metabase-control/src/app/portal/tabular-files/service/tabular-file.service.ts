import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { ApplicationError } from '../../../shared/errors/application-error';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';
import { parseCsvTable } from '../helper/csv-table.parser';
import {
   TABULAR_FILE_RATE_LIMIT,
   TABULAR_FILE_RATE_LIMIT_WINDOW_SECONDS
} from '../helper/tabular-file.limits';
import { parseXlsxTable } from '../helper/xlsx-table.parser';
import type { TabularFileTable } from '../types/tabular-file.types';

const ZIP_SIGNATURE = Buffer.from('PK\x03\x04', 'latin1');

/** Converts in memory and returns the result: the file and its rows are never stored or logged. */
@Injectable()
export class TabularFileService {
   constructor(
      private readonly cache: RedisJsonCacheService,
      private readonly logger: Logger
   ) {}

   async convert(
      file: StoredUploadFile | undefined,
      viewer: string
   ): Promise<TabularFileTable> {
      if (!file)
         throw new ApplicationError('tabular_file_missing', 'bad_request');
      await this.consumeRateLimit(viewer);
      const name = file.originalname.toLowerCase();
      if (name.endsWith('.csv')) {
         return { format: 'csv', rows: parseCsvTable(file.buffer) };
      }
      if (
         name.endsWith('.xlsx') &&
         file.buffer.subarray(0, ZIP_SIGNATURE.length).equals(ZIP_SIGNATURE)
      ) {
         return { format: 'xlsx', rows: parseXlsxTable(file.buffer) };
      }
      throw new ApplicationError('tabular_file_unsupported', 'bad_request');
   }

   /** Parsing runs on the event loop, so one user cannot repeat it freely. */
   private async consumeRateLimit(viewer: string): Promise<void> {
      const identity = createHash('sha256').update(viewer).digest('hex');
      const result = await this.cache
         .consumeRateLimit(
            `metabase:rate-limit:tabular-files:${identity}`,
            TABULAR_FILE_RATE_LIMIT,
            TABULAR_FILE_RATE_LIMIT_WINDOW_SECONDS
         )
         .catch((error: unknown) => {
            // The files are small and bounded: a cache outage must not stop the page.
            this.logger.warn({
               event: 'tabular_file.rate_limit_unavailable',
               cause: error instanceof Error ? error.name : 'unknown'
            });
            return undefined;
         });
      if (result && !result.allowed) {
         throw new HttpException(
            {
               code: 'tabular_file_rate_limited',
               details: { retryAfterSeconds: result.retryAfterSeconds }
            },
            HttpStatus.TOO_MANY_REQUESTS
         );
      }
   }
}
