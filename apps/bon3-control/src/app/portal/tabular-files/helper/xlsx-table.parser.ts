import { XMLParser } from 'fast-xml-parser';
import { strFromU8, unzipSync } from 'fflate';
import { ApplicationError } from '../../../shared/errors/application-error';
import type { TabularFileRow } from '../types/tabular-file.types';
import {
   appendTabularRow,
   assertTabularFileHasRows
} from './tabular-file-rows';
import { TABULAR_FILE_MAX_UNPACKED_BYTES } from './tabular-file.limits';
import type {
   XlsxCell,
   XlsxRelationshipsDocument,
   XlsxRichText,
   XlsxSharedStringsDocument,
   XlsxWorkbookDocument,
   XlsxWorksheetDocument
} from '../types/xlsx-document.types';

const WORKBOOK = 'xl/workbook.xml';
const WORKBOOK_RELATIONSHIPS = 'xl/_rels/workbook.xml.rels';
const SHARED_STRINGS = 'xl/sharedStrings.xml';
const WORKBOOK_PART =
   /^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/;
const REPEATED_ELEMENTS = new Set([
   'sheet',
   'Relationship',
   'si',
   'r',
   'row',
   'c'
]);
/** Excel keeps 15 significant digits: a longer number has already lost its last digits. */
const FIRST_IMPRECISE_NUMBER = 1e15;

const xml = new XMLParser({
   ignoreAttributes: false,
   attributeNamePrefix: '',
   removeNSPrefix: true,
   parseTagValue: false,
   parseAttributeValue: false,
   trimValues: false,
   htmlEntities: false,
   alwaysCreateTextNode: true,
   isArray: (name, _path, _leaf, isAttribute) =>
      !isAttribute && REPEATED_ELEMENTS.has(name)
});

/** Reads the first sheet. Formulas give their saved result; dates stay Excel serial numbers. */
export function parseXlsxTable(buffer: Buffer): TabularFileRow[] {
   const parts = unpackWorkbook(buffer);
   const sharedStrings = readSharedStrings(parts);
   const sheet = readXml<XlsxWorksheetDocument>(parts, firstSheetPath(parts));
   const rows: TabularFileRow[] = [];
   let previousRow = 0;
   for (const row of sheet.worksheet?.sheetData?.row ?? []) {
      const rowNumber = Number(row.r) || previousRow + 1;
      previousRow = rowNumber;
      appendTabularRow(
         rows,
         rowNumber,
         readCells(row.c ?? [], rowNumber, sharedStrings)
      );
   }
   assertTabularFileHasRows(rows);
   return rows;
}

function unpackWorkbook(buffer: Buffer): Record<string, Uint8Array> {
   let unpackedBytes = 0;
   try {
      return unzipSync(buffer, {
         filter: entry => {
            if (!WORKBOOK_PART.test(entry.name)) return false;
            unpackedBytes += entry.originalSize;
            if (unpackedBytes > TABULAR_FILE_MAX_UNPACKED_BYTES) {
               throw new ApplicationError(
                  'tabular_file_too_large',
                  'too_large'
               );
            }
            return true;
         }
      });
   } catch (error) {
      if (error instanceof ApplicationError) throw error;
      throw invalidFile(error);
   }
}

function firstSheetPath(parts: Record<string, Uint8Array>): string {
   const workbook = readXml<XlsxWorkbookDocument>(parts, WORKBOOK);
   const relationships = readXml<XlsxRelationshipsDocument>(
      parts,
      WORKBOOK_RELATIONSHIPS
   );
   const sheetId = workbook.workbook?.sheets?.sheet?.[0]?.id;
   const target = relationships.Relationships?.Relationship?.find(
      relationship => relationship.Id === sheetId
   )?.Target;
   if (!sheetId || !target) throw invalidFile();
   return target.startsWith('/') ? target.slice(1) : `xl/${target}`;
}

function readSharedStrings(parts: Record<string, Uint8Array>): string[] {
   if (!parts[SHARED_STRINGS]) return [];
   const document = readXml<XlsxSharedStringsDocument>(parts, SHARED_STRINGS);
   return (document.sst?.si ?? []).map(richText);
}

function readXml<TDocument>(
   parts: Record<string, Uint8Array>,
   path: string
): TDocument {
   const part = parts[path];
   if (!part) throw invalidFile();
   const text = strFromU8(part);
   // A workbook never needs a DTD; refusing it rules out entity expansion.
   if (/<!DOCTYPE/i.test(text)) throw invalidFile();
   try {
      return xml.parse(text) as TDocument;
   } catch (error) {
      throw invalidFile(error);
   }
}

function readCells(
   cells: readonly XlsxCell[],
   rowNumber: number,
   sharedStrings: readonly string[]
): string[] {
   const values: string[] = [];
   let position = 0;
   for (const cell of cells) {
      position = columnIndex(cell.r) ?? position;
      const value = cellText(cell, rowNumber, sharedStrings);
      // A styled empty cell can sit in the last Excel column; only values count.
      if (value !== '') {
         while (values.length < position) values.push('');
         values[position] = value;
      }
      position += 1;
   }
   return values;
}

function columnIndex(reference: string | undefined): number | undefined {
   const letters = /^([A-Z]+)\d+$/.exec(reference ?? '')?.[1];
   if (letters === undefined) return undefined;
   let index = 0;
   for (const letter of letters) index = index * 26 + letter.charCodeAt(0) - 64;
   return index - 1;
}

function cellText(
   cell: XlsxCell,
   rowNumber: number,
   sharedStrings: readonly string[]
): string {
   const value = cell.v?.['#text'] ?? '';
   switch (cell.t) {
      case 's': {
         const shared = sharedStrings[Number(value)];
         if (shared === undefined) throw invalidFile();
         return shared;
      }
      case 'inlineStr':
         return cell.is ? richText(cell.is) : '';
      case 'str':
      case 'e':
         return value;
      case 'b':
         return value === '1' ? 'TRUE' : 'FALSE';
      default:
         return numberText(value, rowNumber);
   }
}

function richText(text: XlsxRichText): string {
   const direct = text.t?.['#text'] ?? '';
   return direct + (text.r ?? []).map(run => run.t?.['#text'] ?? '').join('');
}

/**
 * A long account number saved as a number is already wrong in the file, and
 * sending money by it must not be possible: the whole file is refused so its
 * owner formats the column as text.
 */
function numberText(value: string, rowNumber: number): string {
   const text = value.trim();
   if (text === '') return '';
   const number = Number(text);
   if (!Number.isFinite(number)) throw invalidFile();
   if (Math.abs(number) >= FIRST_IMPRECISE_NUMBER) {
      throw new ApplicationError(
         'tabular_file_number_precision_lost',
         'bad_request',
         { details: { rowNumber } }
      );
   }
   return String(number);
}

function invalidFile(cause?: unknown): ApplicationError {
   return new ApplicationError('tabular_file_invalid', 'bad_request', {
      cause
   });
}
