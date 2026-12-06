import { ApplicationError } from '../../../shared/errors/application-error';
import type { TabularFileRow } from '../types/tabular-file.types';
import {
   appendTabularRow,
   assertTabularFileHasRows
} from './tabular-file-rows';

const DELIMITERS = [',', ';', '\t'] as const;

export function parseCsvTable(buffer: Buffer): TabularFileRow[] {
   const text = decodeCsv(buffer);
   if (text.includes('\0')) {
      throw new ApplicationError('tabular_file_invalid', 'bad_request');
   }
   const rows = readRows(text, detectDelimiter(text));
   assertTabularFileHasRows(rows);
   return rows;
}

/** Excel saves Persian CSV as UTF-8 with BOM, UTF-16 ("Unicode text") or Windows-1256. */
function decodeCsv(buffer: Buffer): string {
   if (buffer[0] === 0xff && buffer[1] === 0xfe) {
      return new TextDecoder('utf-16le').decode(buffer);
   }
   try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
   } catch {
      return new TextDecoder('windows-1256').decode(buffer);
   }
}

function detectDelimiter(text: string): string {
   const firstLine = text.trimStart().split(/\r?\n/, 1)[0] ?? '';
   const unquoted = firstLine.replace(/"[^"]*"/g, '');
   let best: string = DELIMITERS[0];
   let bestCount = 0;
   for (const delimiter of DELIMITERS) {
      const count = unquoted.split(delimiter).length - 1;
      if (count > bestCount) {
         best = delimiter;
         bestCount = count;
      }
   }
   return best;
}

function readRows(text: string, delimiter: string): TabularFileRow[] {
   const rows: TabularFileRow[] = [];
   let cells: string[] = [];
   let cell = '';
   let quoted = false;
   let line = 1;
   let rowLine = 1;

   const endRow = (): void => {
      cells.push(cell);
      appendTabularRow(rows, rowLine, cells);
      cells = [];
      cell = '';
   };

   for (let index = 0; index < text.length; index += 1) {
      const char = text.charAt(index);
      if (char === '\n') line += 1;
      if (quoted) {
         if (char !== '"') cell += char;
         else if (text.charAt(index + 1) === '"') {
            cell += '"';
            index += 1;
         } else quoted = false;
      } else if (char === '"' && cell === '') quoted = true;
      else if (char === delimiter) {
         cells.push(cell);
         cell = '';
      } else if (char === '\n') {
         endRow();
         rowLine = line;
      } else if (char !== '\r') cell += char;
   }
   if (quoted) {
      throw new ApplicationError('tabular_file_invalid', 'bad_request');
   }
   endRow();
   return rows;
}
