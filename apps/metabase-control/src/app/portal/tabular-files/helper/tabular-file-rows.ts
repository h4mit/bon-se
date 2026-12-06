import { ApplicationError } from '../../../shared/errors/application-error';
import type { TabularFileRow } from '../types/tabular-file.types';
import {
   TABULAR_FILE_MAX_COLUMNS,
   TABULAR_FILE_MAX_ROWS
} from './tabular-file.limits';

/** Trims the cells and keeps the row only when it has a value; enforces the size limits. */
export function appendTabularRow(
   rows: TabularFileRow[],
   rowNumber: number,
   rawCells: readonly string[]
): void {
   const cells = rawCells.map(cell => cell.trim());
   while (cells.at(-1) === '') cells.pop();
   if (cells.length > 0) {
      if (cells.length > TABULAR_FILE_MAX_COLUMNS) {
         throw new ApplicationError(
            'tabular_file_too_many_columns',
            'bad_request'
         );
      }
      if (rows.length >= TABULAR_FILE_MAX_ROWS) {
         throw new ApplicationError(
            'tabular_file_too_many_rows',
            'bad_request'
         );
      }
      rows.push({ rowNumber, cells });
   }
}

export function assertTabularFileHasRows(
   rows: readonly TabularFileRow[]
): void {
   if (rows.length === 0) {
      throw new ApplicationError('tabular_file_empty', 'bad_request');
   }
}
